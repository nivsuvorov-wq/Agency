# KEY OS — AP-01 migration registry and dependency proposal

> **CURRENT-STATE NOTICE — 2026-12-14:** This is a historical AP-01 design/provenance record. Its earlier proposed migration slots and dated findings are superseded by the canonical sequence below and the current Release Control. Do not use sections 1–17 to select, register, rename or execute migrations. The active Event Core manifest on `main` remains 001–025. All AP-01 candidates remain deferred and unregistered. The only active task order is `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md`.

**Date:** 2026-12-13  
**Package:** AP-01 preparation only  
**Status:** DESIGN PROPOSAL / NOT AN EXECUTABLE REGISTRY  
**Main planning baseline:** `e2d0af977bd4e9735fad2c7fb65dc56a346029a3`  
**AP-00 source baseline:** `8b287a5b06002e3e1d3d249955182b2cf49341cc`  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED

> This document is a migration design and provenance record. It is not a migration runner allowlist, not authorization to create/rename SQL files, and not approval to apply any migration. Proposed sequence numbers below are reserved planning slots only.

## 1. Objective and hard rules

Establish one collision-free migration sequence that:
- preserves every current `main` migration and its content identity;
- imports only the bounded schema capabilities needed for the buyer-to-commission first release;
- keeps developer inventory authority external to KEY OS;
- supports both fresh-install and upgrade paths without guessing the database's applied history;
- records source branch, original donor filename and blob SHA for every selected capability;
- excludes seller intake, secondary-market inventory, rental workflow, generic workflow engine and Finance Agent;
- does not infer migration application from file presence or README instructions.

No source or SQL files were modified while preparing this proposal. No migration was executed.

## 2. Current main SQL inventory — immutable preserve set

The following inventory was fetched directly from `main` at planning baseline `e2d0af977bd4e9735fad2c7fb65dc56a346029a3`. Blob SHAs are the exact Git object identities, not runtime checksums or proof of application.

| File | Git blob SHA | Classification |
|---|---|---|
| `001_init.sql` | `6df653ed637988a958fd6bd32c424352bd6d041a` | Main source; preserve unchanged |
| `002_phone_key_normalization.sql` | `2144649a23b9e004eb91e42a4b956df3ccd6fadb` | Legacy forward-only; excluded from fresh install |
| `003_crm_interactions_tasks.sql` | `33825e2a58b0bf981c07738594f48c396a1a7b11` | Main source; preserve unchanged |
| `004_responsible_user_fk.sql` | `70dde8109e95cff5bed7988ede8aad48f3484051` | Main source; preserve unchanged |
| `004_responsible_user_preflight.sql` | `d302a82a272a4acb0a7ac3727fcce8c4d9075ae0` | Manual diagnostic; never auto-apply |
| `005_crm_audit_events.sql` | `710f24bd2c2d03ebefea3d344e746d7ff7f4e053` | Main source; preserve unchanged |
| `006_audit_append_only.sql` | `2140691a150d1cf635019782c18d7f0c6d8afdef` | Main source; preserve unchanged |
| `007_phone_key_ru_normalization.sql` | `4e97d0fe500c69740d27df87de8567ea352ad379` | Main source; preserve unchanged |
| `007_phone_key_ru_normalization_preflight.sql` | `1b92ab7f078fbe75673cef0708d151d96032c88f` | Manual diagnostic; never auto-apply |
| `008_scope_list_order_indexes.sql` | `53ef24fef82c8c655d34ea15ec866e640e50def4` | Main source; preserve unchanged |
| `009_relational_integrity_constraints.sql` | `9486a7fd132aa46a8444619d1f8a1755661779a8` | Main source; preserve unchanged |
| `009_relational_integrity_preflight.sql` | `d0b702f63e9ed9ef6c14019dffcef944f655d77f` | Manual diagnostic; never auto-apply |
| `010_task_assignment_version.sql` | `c0e0b78afa47e23bb60c60c88442eee52900fe13` | Main source; preserve unchanged |
| `011_crm_deals.sql` | `8271dd030ae3be4aa3e98e179db6f6474349e778` | Main source; preserve unchanged |
| `012_finance_core.sql` | `1c3f1400d9488fed445618213757f66e0c39b6b2` | Main source; preserve unchanged |
| `013_employee_sessions.sql` | `1e429c1824527cfc8b37d3070dbee23553e560bb` | Main source; preserve unchanged |
| `014_employee_credentials.sql` | `2a4668045c4959c794cd36d83846528a692b54d2` | Main source; preserve unchanged |
| `015_argon2_phc_parameter_order.sql` | `a8508ca2d8bb546932c4599757fed7dbca7ad4e6` | Main source; preserve unchanged |
| `016_login_rate_limit_buckets.sql` | `ab67d6c0196e30a9890312ef02cced2d47e36845` | Main source; preserve unchanged |
| `017_lead_assignment.sql` | `a2e5131b3fe36122dd5b0b802326d7fb7347417e` | Main source; preserve unchanged |
| `018_employee_mfa_state.sql` | `b63643694741a25a273afb991f29873089c6a673` | Main source; preserve unchanged |
| `019_employee_auth_challenges.sql` | `07be95a1008bdc542d2862e44ac9d31fee4edcdc` | Main source; preserve unchanged |
| `020_crm_history_integrity.sql` | `108b6a9093484faa57f4425def04396ae3b82da6` | Main source; preserve unchanged |
| `020_crm_history_integrity_preflight.sql` | `75af25778ce4ba117a9fa343a1b6d7d44576094f` | Manual diagnostic; never auto-apply |

### Main sequence rules

- Preserve `001_init.sql` and `003` through `020_crm_history_integrity.sql` exactly as they are.
- `020_crm_history_integrity.sql` remains the canonical main migration 020. It is not replaceable by a donor catalogue migration.
- `002_phone_key_normalization.sql` is a legacy forward migration, not an unconditional fresh-install step; the main README describes it for an older schema state.
- The three preflight scripts are separate manual diagnostics and must never be discovered by a wildcard or included in an ordered migration allowlist.
- The main README's preflight requirements for 004, 007, 009 and 020 remain intact.
- This Git inventory cannot establish which migrations, if any, have been applied to any live or local database.

## 3. Donor provenance and current divergence

| Donor | Current ref / SHA | Relation to current main | Use |
|---|---|---|---|
| PR #168 | `integration/pr145-phase-a-extraction-2026-12-13` / `6f4e7ca89b3f8c6de9993a5ac072925e676ea818` | 43 ahead / 198 behind; diverged; open draft | Focused catalogue slice and first-slice runtime source only |
| PR #145 | `feature/key-os-twenty-workspace-foundation` / `27124329e1b2cd1e0f994f1a0991fbcebb117a45` | 1,836 ahead / 308 behind; diverged; open draft, base is another feature branch | Buyer requirements, booking/lifecycle and supporting source references only |
| PR #151 | `feature/key-os-workflow-steps-integrated` / `a264226d51da2dca69623a38fe184e0d147af0f0` | 2,530 ahead / 308 behind; diverged; open draft, base is PR #145 donor | Showing, feedback, signed-contract and calendar source references only |
| PR #160 | `integration/mvp-code-2026-12-13` / `a89fae5b59904e1966e12a7aa82e78404bbfd518` | 336 ahead / 266 behind; diverged; open draft | No wholesale merge; reference only |
| Phase2 continuation | `feature/key-os-phase2-won-milestone-ui` | 5,292 ahead / 308 behind; diverged | Later Buyer Matching v2 and lifecycle refinements; exact-file extraction only |

**Never merge PR #145, #151 or #160 wholesale.** Their histories are highly divergent and contain unrelated subsystems and colliding migration prefixes. PR #168 is also not safe to merge as a whole; its mergeability is false.

## 4. Proposed bounded Phase A migration sequence

The IDs and filenames in the first column are proposed canonical names for a future clean integration branch. Donor filenames and donor blob SHAs are recorded in the source column. These are not yet files in the repository.

| Proposed ID / filename | Source donor file (original filename) | Donor blob SHA | Purpose / dependency |
|---|---|---|---|
| 021 `021_background_job_queue.sql` | PR #145 / phase2: `020_background_job_queue.sql` | `7eae5a2488302e8934149167a331995b23e8e68b` | Durable queue required by the current calendar repository's reminder enqueue path. Does not itself deliver notifications; worker/provider remains a separate acceptance item. |
| 022 `022_lead_request_type_purchase.sql` | New bounded migration; no donor file | — | Add explicit purchase-only `request_type` to buyer intake. Backfill only records proven to be purchase; leave ambiguous/unsupported historical leads unresolved. Do not map seller/rental or unknown intent to purchase. |
| 023 `023_real_estate_catalog.sql` | PR #168: `020_real_estate_catalog.sql` | `59950697b33a21506aa7958b27e7b0087cad40a5` | Developer → project → property catalogue, source/freshness fields, command idempotency and append-only property history. Depends on main users/audit foundations. |
| 024 `024_buyer_matching.sql` | PR #145 / phase2: `024_buyer_matching.sql` | `c6ac91a6ac0ca85110846e6faf9469545f0f96c5` | Buyer requirements and shortlist; depends on leads/users and canonical catalogue. |
| 025 `025_canonical_booking_inventory.sql` | Phase2: `025_canonical_booking_inventory.sql` | `5978c1fb3947f0e4b88bd78dd43178773458dd52` | Add canonical project/property references to CRM deal booking record; depends on catalogue and main `key_deals`. Must not mutate developer stock or imply an inventory lock. |
| 026 `026_deal_lifecycle.sql` | Phase2: `026_deal_lifecycle.sql` | `95c6257dd86467d82b0a0742c07f4fc0d21e441f` | Append-only deal lifecycle seeded from booking; depends on main deals/users. |
| 027 `027_crm_attachments.sql` | Phase2: `034_crm_attachments.sql` | `f11f66be91628d5506c7f4c7d642a583cf5db617` | Private attachment metadata foundation for optional signed-contract evidence; file bytes/storage service are not created by SQL. |
| 028 `028_crm_calendar_events.sql` | Phase2: `035_crm_calendar_events.sql` | `9d44fcc7fa3091643a05eeb85725ce6e0aa27538` | Canonical CRM calendar event; depends on main leads/contacts/users. Add a composite `(lead_id, contact_id)` FK to main 009's `key_leads_lead_contact_uq` after mismatch preflight. |
| 029 `029_workflow_trigger_outbox.sql` | Phase2: `040_workflow_trigger_outbox.sql` | `ad9cec1959c6d1b89892a55f0705e60740e45ea3` | Narrow transactional audit→outbox boundary. Depends on main audit events and 021 queue; does not require the generic workflow engine. |
| 030 `030_crm_showing_integrity.sql` | PR #151: `054_crm_showing_integrity.sql` | `19a9b3c65a323b7cd9d4f287bfbd8fad9073aa13` | Extend existing calendar events with showing purpose, responsible agent and explicit attendance outcome. Depends on 028 and main interactions/users. |
| 031 `031_crm_showing_recontact_tasks.sql` | PR #151: `055_crm_showing_recontact_tasks.sql` | `ffd40e8d72af6fd2d3fd0ec2373bb7987ea010a5` | Event-scoped no-show follow-up task without fabricating an interaction. Depends on 030 and main tasks. |
| 032 `032_calendar_event_properties.sql` | PR #151: `057_calendar_event_properties.sql` | `fc2f5b27aa3656a2f8fa735e0f23b23f424f2000` | Link one showing to one or more canonical properties; depends on 023, 028 and 030. |
| 033 `033_calendar_event_command_idempotency.sql` | Phase2: `074_calendar_event_command_idempotency.sql` | `19c3725477c487f8de41119d96e696bd7365c7ae` | Replay ledger for calendar create/update/attendance/response; depends on 028. |
| 034 `034_buyer_matching_v2_requirement_metadata.sql` | Phase2: `062_buyer_matching_v2_requirement_metadata.sql` | `4f374e1574bd84533d62a5744713ece39407598d` | Explicit property-type intent and criterion importance; depends on 024. |
| 035 `035_calendar_event_property_feedback.sql` | Phase2: `063_calendar_event_property_feedback.sql` | `f5057986d446ac21b65d7931ec516d134e3605fe` | Append-only, versioned buyer reaction to each shown property; depends on 032 and 030. |
| 036 `036_workflow_outbox_property_feedback_events.sql` | Phase2: `064_workflow_outbox_property_feedback_events.sql` | `55d73b4834fdd5131a63df78299230848d6e547f` | Allow the two property-feedback event types in the narrow outbox; depends on 029. |
| 037 `037_buyer_feedback_history_lookup_index.sql` | Phase2: `065_buyer_feedback_history_lookup_index.sql` | `1643780b2a449f855909fede0fd5b246df7daf7a` | Read-path index for buyer feedback history; depends on 035. |
| 038 `038_deal_lifecycle_schema_alignment.sql` | Phase2: `071_deal_lifecycle_schema_alignment.sql` | `457588ba0018e3a296f5e926aff0b56dff38443f` | Add `signed_at`, optional attachment reference and approved lifecycle status set; depends on 026 and 027. |
| 039 `039_signed_contract_evidence_attachment_retention.sql` | Phase2: `072_signed_contract_evidence_attachment_retention.sql` | `67aacc34162cc8372ff59082d3e24c9d7bf7b4b8` | Protect any optional attachment referenced as signed-contract evidence; depends on 027 and 038. |
| 040 `040_signed_contract_evidence_database_validation.sql` | Phase2: `073_signed_contract_evidence_database_validation.sql` | `711832e0f696c7b7ac4fc16b08d516cd553f3e99` | Enforce manager confirmation and clean optional attachment if one is supplied; depends on 027 and 038. |

### Explicitly excluded from this first-release sequence

- `021_job_scheduler.sql`: no approved requirement for recurring schedules in the buyer workflow.
- `022_crm_saved_views.sql`, `022_object_relation_metadata.sql`, `023_record_relations.sql`, object field metadata and custom fields: not prerequisites for buyer-to-commission acceptance.
- `027_marketing_spend_ledger.sql`, `028_agent_commission_allocations.sql`, `029_agent_kpi_plans.sql` and donor finance extensions: separate finance policy and AP-06 scope; do not introduce Finance Agent.
- Workflow engine/policy/execution migrations `031`–`053`, except the narrow outbox migration `040_workflow_trigger_outbox.sql`: generic workflow runtime is not a first-release prerequisite.
- PR #151 migrations `045`–`053`: generic workflow execution steps/effects/provider registry are not required for buyer intake, matching, showing or deal lifecycle.
- `056_deal_signed_contract_evidence.sql` and `060_deal_signed_contract_optional_evidence.sql`: superseded for the selected lifecycle path by the later schema alignment migration 071; do not apply both historical variants.
- `058_crm_attachment_scanning_state.sql` and `059_crm_attachment_manager_review.sql`: not required by the selected minimum schema path because 034 already carries scan state/result/time and 073 validates optional evidence. Revisit only if the chosen upload workflow explicitly depends on the added states/review fields.
- `061_deal_developer_document_handoff.sql`: its status expansion is covered by selected migration 071; no duplicate application.
- Finance/accounting, marketing and broad automation migrations are deferred.

## 5. Critical schema and behavior reconciliation gates

### 5.1 Catalogue availability semantics — BLOCKER

The selected PR #168 catalogue migration models `external_availability` as a developer/source-reported observation (`available`, `unavailable`, `unknown`) with source metadata and checked timestamps. `key_properties` has no `status` column at all. The `status` field belongs only to `key_developers` and `key_projects` and represents the agency-maintained partner/project record state.

The mismatch affects three donor paths: Buyer Matching filters and projects `p.status`; Calendar reads `p.status` in linked-unit projections; Showing Feedback selects `p.status AS property_status`. Adapt all three to `external_availability` plus `availability_checked_at`. Do not add a property status column merely to satisfy legacy donor SQL, and do not conflate an agency-side reservation state with the developer's stock observation. No numeric freshness threshold is approved; until one is, treat the field as last-reported information and require manual/developer reconfirmation before client-facing availability promises. No source merge is authorized by this proposal.

### 5.2 Booking is an agency record of developer confirmation — BLOCKER

The selected booking/deal repository contract states that KEY OS is not the inventory/reservation authority. A booking command records the agency's report of an external developer confirmation for a specific canonical property; it does not reserve, lock or mutate developer inventory. Keep this explicit in schema comments, API, UI and tests.

The owner-approved rule remains: recording developer booking confirmation does **not** require a mandatory URL or uploaded document. Actor, timestamp and known terms can be recorded directly. This is separate from signed-contract evidence.

### 5.3 Signed contract and CRM outcome

The selected lifecycle refinement (071) requires `signed_at` for `contract_signed` and allows `evidence_attachment_id` to be null. Migration 073 requires an active manager to confirm the milestone; if optional evidence is supplied, it must be a clean available attachment on the same deal. Therefore:
- signed contract milestone, not booking preference, is the `won` commercial outcome;
- attachment is optional, not a mandatory prerequisite;
- booking confirmation remains separately recordable without a document;
- the commercial read model should derive `won` from the committed manager-confirmed `contract_signed` event; do not write `won` into operational `key_leads.status` or create a second writable outcome field without separate approval.

### 5.4 Purchase-only intake discriminator — NEW MIGRATION REQUIRED

Main lead schema currently uses legacy `interest_type` / `interest`; a dedicated `request_type='purchase'` discriminator is not established. PR #168's donor `crm-http.mjs` intake payload also accepts legacy `property`, `interestType` and `interest`, not an explicit purchase `request_type`. Migration 022 alone is therefore insufficient: AP-02 must update and validate the ingress/API payload contract and any buyer form mapping as one bounded change. Migration 022 must:
- add an explicit request type with only `purchase` accepted for the first-release intake path;
- backfill only leads with unambiguous purchase evidence;
- leave rental, seller, unknown and conflicting historical intent unresolved for manager review;
- never auto-convert seller/rental/unknown to purchase or auto-disqualify them;
- keep seller data out of request payloads and buyer requirement details.

No migration or backfill is authorized until a data inventory and reversible upgrade plan are reviewed.

### 5.5 Calendar queue and outbox

The current donor calendar repository enqueues reminder jobs through `key_background_jobs`; migration 021 is therefore a schema dependency if that repository is used unchanged. The queue table does not prove a worker, provider integration, delivery or monitoring exists. Do not promise reminders until those runtime gates pass.

The property-feedback repository writes through the narrow workflow trigger outbox. Migrations 029 and 036 provide only the transactional outbox/event-type contract. They do not authorize or require the generic workflow engine or automated external actions.

## 6. Migration safety findings from source review

1. PR #168's registry assigns 020 to catalogue and omits main's 020 history-integrity migration. Never apply that registry as written.
2. PR #145 contains duplicate donor prefixes 020, 021, 022 and 023. The evolved Phase2 branch contains additional collisions 030 and 061. Do not use wildcard discovery or import the entire donor directory.
3. Donor migrations are not uniformly idempotent. For example, the canonical booking migration adds unique/FK constraints without `IF NOT EXISTS`; it requires a clean one-time execution design and explicit preflight, not blind rerun.
4. Deal lifecycle migration 026 seeds an initial lifecycle event for existing `key_deals`; this must be tested against existing rows, sequence constraints and append-only triggers.
5. The selected attachment/lifecycle path 027→038→039→040 must be checked for trigger ordering, optional evidence behavior, manager-only confirmation and historical row compatibility.
6. Calendar event migration 028, showing migration 030, property links 032, feedback 035, outbox event types 036 and idempotency 033 must be tested as a single transaction-safe chain.
7. The buyer requirement defaults in 024 must not turn legacy default `property_type='apartment'` into explicit buyer intent. Migration 034 correctly adds an explicitness flag with default false; preserve that.
8. No migration checksums, applied-history table contents, production DB version, data volume or backup state were accessible in AP-01 preparation.

## 7. Dependency graph

```text
MAIN 001..020 (preserve; 002 legacy-only)
  ├─ 021 background job queue
  │    ├─ 029 workflow trigger outbox
  │    │    └─ 036 property-feedback event types
  │    └─ 028 calendar events
  │         ├─ 030 showing integrity
  │         │    ├─ 031 no-show recontact tasks
  │         │    └─ 032 event ↔ canonical properties
  │         │          └─ 035 property feedback
  │         │                └─ 037 feedback history index
  │         └─ 033 calendar command idempotency
  ├─ 022 purchase request type
  └─ 023 developer catalogue
       ├─ 024 buyer requirements / shortlist
       │    └─ 034 Buyer Matching v2 metadata
       └─ 025 canonical booking refs
            └─ 026 deal lifecycle
                 └─ 027 private attachments
                      └─ 038 signed-contract lifecycle alignment
                           ├─ 039 optional evidence retention
                           └─ 040 manager/database validation
```

The graph is a proposed dependency map, not an execution-ready migration runner order. A final topological order and transaction boundaries must be validated against exact SQL references before implementation.

## 8. Required AP-01 exit evidence

AP-01 preparation is not complete until the following are available:

- reviewed final allowlist with one unique migration ID per migration and one immutable source SHA per selected donor;
- full SQL dependency scan (tables, columns, functions, triggers, constraints, indexes, extensions, data backfills);
- exact SQL diff and compatibility review for each selected migration;
- explicit data preflight/backfill/rollback strategy for request_type and any existing leads/deals;
- fresh-install order and upgrade order defined separately;
- migration history strategy for unknown existing databases (no guessing or fake applied rows);
- checksums recorded in the migration ledger and verified against file bytes;
- disposable PostgreSQL environment with pinned PostgreSQL version and deterministic fixtures;
- executed tests for clean install, upgrade, rerun policy, rollback/failure recovery, concurrency, constraints and data invariants;
- explicit owner approval before creating or modifying migration/source files.

## 9. Current disposition

| Gate | Result |
|---|---|
| Main migration inventory + blob identities | **PASS — static Git inventory** |
| Main 020 preserved | **PASS — explicit** |
| Donor prefix collisions identified | **PASS — inventory** |
| Bounded first-release migration proposal | **DRAFT — review required** |
| Catalogue ↔ Matching schema alignment | **BLOCKED** |
| Purchase-only request_type migration design | **DRAFT — data preflight required** |
| SQL dependency/constraint compatibility | **PARTIAL — static review only** |
| Fresh install / upgrade execution | **NOT RUN** |
| Applied migration history / checksums | **UNKNOWN** |
| Disposable PostgreSQL / tests | **UNAVAILABLE / NOT RUN** |
| Authorization to edit SQL/source | **NOT GRANTED by this proposal** |

**AP-01 disposition: PREPARATION IN PROGRESS; NO MIGRATION EXECUTION AUTHORIZED.**

Next permitted slice: finish the catalogue↔matching schema contract and run a complete static dependency/constraint review of the proposed 021–040 sequence. Do not start SQL implementation or PostgreSQL acceptance until the final allowlist is reviewed and a disposable database plus explicit test path are available.

**No code, schema, migration, API, UI, permissions or finance policy was changed.**  
**Release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.**

## 10. Additional source-wiring gates from static code inspection

### 10.1 Current main HEAD after documentation synchronization

The planning inventory was captured at `e2d0af977bd4e9735fad2c7fb65dc56a346029a3`. All subsequent commits in this AP-01 documentation pass change only `docs/` paths; GitHub compare from the planning inventory reports no SQL or application-source changes. The main SQL inventory and blob identities in §2 therefore remain valid on current `main`, including after this documentation update.

### 10.2 Lead outcome synchronization is not supplied by the donor lifecycle repository

Static inspection confirms the donor `deal-lifecycle-repository.mjs` appends `contract_signed` and a deal audit event but does not write a separate lead outcome. Main `key_leads` has operational `status` and `qualification_status`, but no `commercial_outcome` column; the deal lifecycle enum also has no literal `won` state. Therefore do not write `won` into `key_leads.status` or add an unapproved second source of truth. AP-05 must choose and test one canonical representation: preferably derive read-model commercial outcome `won` from the manager-confirmed `contract_signed` lifecycle event, while keeping `closed` and qualification independent. `lost` remains unavailable until its reason/evidence and transition policy are approved. If a persisted outcome field is later required, it must be separately approved and transactionally synchronized with the lifecycle event.

### 10.3 Calendar reminder queue is not notification delivery

The donor `crm-calendar-event-repository.mjs` imports `background-job-repository.mjs` and enqueues 24-hour / 1-hour reminder jobs. Migration 021 provides the queue table; it does not provide a worker, provider credentials, delivery receipts, retries at provider boundary or operational monitoring. First-release acceptance may prove event scheduling and queue insertion only. Actual reminder delivery is a separate capability and must remain disabled/unpromised until its worker/provider path is independently accepted.

### 10.4 Property feedback has a narrow outbox dependency, not a workflow-engine dependency

The donor `crm-showing-feedback-repository.mjs` uses `crm-workflow-trigger-outbox-repository.mjs`. Its database dependency is the narrow outbox migration 029 plus migration 036's property-feedback event-type extension (donor filenames 040 and 064 respectively). This does not justify importing generic workflow policy/execution migrations 031–053. Any downstream workflow dispatch remains deferred until separately approved and tested.

### 10.5 Signed-contract optional evidence boundary

The selected lifecycle sequence uses attachments metadata migration 027, lifecycle alignment 038, retention 039 and database validation 040. `contract_signed` requires `signed_at`; attachment evidence may be null. If an attachment is supplied, it must belong to the same deal and be clean/available with hash and scan timestamp; the confirmation actor must be an active manager. The database metadata table does not provide object storage, upload authorization, malware scanning service or a delivery/retrieval API. Those remain separate runtime gates. The owner-approved no-document rule for developer booking confirmation remains unchanged.

### 10.6 Migration execution characteristics requiring SQL review

- The selected canonical booking migration 025 adds unique/FK constraints without idempotent existence guards. The final implementation must either add safe catalog guards or rely on a strictly enforced one-time migration ledger; rerun expectations must be explicit.
- Deal lifecycle migration 026 creates the append-only event table and seeds an initial `booking_confirmed` event for existing `key_deals`. The upgrade preflight must count and validate existing deals and existing lifecycle rows before applying it.
- The selected lifecycle schema alignment migration 038 replaces status constraints and adds `signed_at`/optional attachment semantics with a `NOT VALID` check. Historical rows and future inserts must be tested separately.
- The calendar event, showing integrity, property link, feedback, outbox event-type and command-idempotency migrations must be exercised together; source presence alone is insufficient.

These are static source findings only. No tests, SQL execution or database inspection were performed.

### 10.7 Additional DDL and transaction-boundary review

- Original donor attachment migration `034_crm_attachments.sql` and calendar idempotency migration `074_calendar_event_command_idempotency.sql` do not contain explicit `BEGIN/COMMIT` wrappers. The canonical integration runner must wrap each selected migration in an explicit transaction, or the new canonical files must add reviewed transaction boundaries. Do not rely on partial DDL execution being harmless.
- The attachment metadata schema has `uploaded_by`, `deleted_by` and attachment-audit `actor_id` UUIDs without foreign keys to `key_users`. Decide whether this is intentional historical retention or an integrity gap; do not silently add/delete actor FK semantics during extraction.
- The calendar event base migration has separate FKs for `lead_id` and `contact_id`; showing integrity adds a unique composite key for event/lead/contact and uses it for interaction/task references, but does not itself enforce that the event's lead and contact are the same pair in `key_leads`. Main migration 009 already establishes `key_leads_lead_contact_uq (lead_id, contact_id)`, so the canonical calendar migration should add a composite FK from `key_calendar_events(lead_id, contact_id)` to that target, preceded by a mismatch preflight. The server command must still validate the pair transactionally.
- The showing feedback repository checks that the current principal is the responsible agent and that the showing window has ended. The database trigger checks completed/held showing integrity but does not independently bind `actor_id` to `responsible_agent_id` or check the end-time condition on insert. Treat those as explicit API authorization/time-window tests; decide whether the DB boundary should also enforce them.
- Calendar event command idempotency has update/delete guards but no truncate guard in its donor migration. Review whether the append-only policy requires a truncate guard, consistent with audit/outbox tables.
- Buyer Matching v2 metadata uses JSONPath functions for criterion validation. Pin and test the PostgreSQL major version that supports the exact expression; the current main inventory does not declare a tested runtime DB version.

### 10.8 Refined AP-01 blockers

The static dependency review now has four cross-cutting blockers before a final allowlist can be approved:
1. Align the selected external-availability catalogue with Buyer Matching, Calendar and Showing Feedback reads; define freshness semantics without inventing a time threshold.
2. Add the calendar lead/contact composite FK using main migration 009's existing unique target; confirm the showing actor/time-window boundary.
3. Decide transaction wrappers, rerun policy and immutability behavior for migrations 025, 027 and 033–036; pin the PostgreSQL major version.
4. Complete the purchase-only `request_type` data preflight and decide the canonical `contract_signed → won` read-model representation; do not overload lead work status.

These are review findings, not proposed code changes. No SQL or runtime tests were run.

### 10.9 Per-migration DDL transaction and rerun review

| Proposed ID | Donor DDL wrapper | Static rerun / data notes |
|---|---|---|
| 021 queue | Explicit transaction | Tables/indexes use IF NOT EXISTS; trigger is dropped/recreated. Queue worker remains unproven. |
| 022 request_type | Must be authored transactionally | New migration; requires legacy lead classification preflight and unresolved handling. |
| 023 catalogue | Explicit transaction | Tables/indexes use IF NOT EXISTS; property history and command ledger have mutation guards. |
| 024 buyer requirements | Explicit transaction | CREATE TABLE IF NOT EXISTS; embedded uniqueness/check constraints. Legacy apartment default must remain non-explicit. |
| 025 booking refs | Explicit transaction | Adds unique/FK constraints without existence guards; strict one-time ledger or guarded rewrite required. |
| 026 lifecycle | Explicit transaction | Seeds existing deals and creates immutable lifecycle triggers; preflight existing deal/lifecycle counts and sequence conflicts. |
| 027 attachments | **No explicit transaction in donor file** | Wrap in transaction. Actor UUID columns without user FKs require explicit decision. |
| 028 calendar | Explicit transaction | Add composite lead/contact FK; preflight existing mismatches before constraint creation. |
| 029 outbox | Explicit transaction | Requires main audit events + 021 queue; append-only semantics and queue linkage. |
| 030 showing integrity | Explicit transaction | Constraint existence guarded in DO blocks; DB-level pair and actor/time rules still need review. |
| 031 recontact tasks | Explicit transaction | Adds nullable event reference and drops interaction NOT NULL; DO-guarded constraints; verify existing task rows. |
| 032 event-property links | Explicit transaction | Trigger validates showing purpose; property-link mutation policy after completion needs acceptance. |
| 033 calendar idempotency | **No explicit transaction in donor file** | Wrap in transaction; update/delete guard exists but no truncate guard. |
| 034 matching metadata | Explicit transaction | JSONPath validation requires pinned PostgreSQL version; DO guards add constraints. |
| 035 property feedback | Explicit transaction | Append-only feedback and held-showing guards; actor binding/end-time DB enforcement not complete. |
| 036 outbox feedback types | Explicit transaction | Drops/re-adds check constraints; apply only after 029 and record immutable checksum. |
| 037 feedback index | Explicit transaction | Additive index; verify query plan after representative fixture load. |
| 038 lifecycle alignment | Explicit transaction | Replaces lifecycle constraints; signed-contract check is NOT VALID for history, enforce new writes. |
| 039 evidence retention | Explicit transaction | Locks any referenced signed-contract attachment against mutation/deletion. |
| 040 manager validation | Explicit transaction | Manager-only signed-contract actor; optional evidence must be clean and same-deal. |

This matrix is static. No SQL parser, PostgreSQL execution, EXPLAIN plan, transaction-failure simulation or migration rerun was performed.


## 11. AP-01 source-contract reconciliation (static, 2026-12-13)

### 11.1 Canonical property availability contract

The selected PR #168 migration `020_real_estate_catalog.sql` defines:

| Entity | Field | Meaning |
|---|---|---|
| `key_developers` | `status` | Agency-maintained partner record state: active/inactive |
| `key_projects` | `status` | Agency-maintained project record state: active/completed/paused/archived |
| `key_properties` | `external_availability` | Developer/source-reported observation: available/unavailable/unknown |
| `key_properties` | `availability_checked_at` | Timestamp of latest availability observation |
| `key_properties` | `source_kind`, `source_label`, `source_note` | Observation provenance |
| `key_properties` | `price_checked_at` | Timestamp of latest price observation |

There is **no `key_properties.status` column** in the selected catalogue schema. The PR #168 repository's `status` filter and payload validation are intentionally limited to developers/projects; properties use the separate `externalAvailability` filter. Do not create a compatibility alias that silently maps property `status` to agency inventory state.

The donor Buyer Matching repository has four incompatible property-status uses: shortlist/read projection (`p.status AS property_status`), shortlist insertion (`status='available'`), candidate query (`p.status='available'`) and interested-state validation (`p.status='available'`). Calendar reads property `status` in its linked-unit projection and JSON aggregate. Showing Feedback reads `p.status AS property_status`. All these must move to `external_availability` plus `availability_checked_at`, and expose the source observation as such. `key_projects.status` and `key_developers.status` remain independent partner/catalogue record states.

The catalogue repository requires `availability_checked_at` for non-unknown observations and `price_checked_at` when price is supplied; the SQL table currently has no matching cross-field CHECK constraints. Add database-level checks in the canonical catalogue migration after verifying legacy/import preflight. Unknown availability should have a null checked timestamp; available/unavailable must have one. A non-null price must have a price-check timestamp.

No approved numeric freshness window was found in the source or owner decisions. Do not invent one. Until an owner-approved freshness policy exists, expose the value as the **last reported observation**, never as live/guaranteed stock; a positive client-facing availability promise requires fresh manual/developer reconfirmation. Missing timestamps remain unknown. The booking/deal lifecycle must never mutate `external_availability`, `availability_checked_at` or property history.

### 11.2 Calendar and showing integrity

- Main migration 009 provides `key_leads_lead_contact_uq (lead_id, contact_id)`. The proposed calendar migration must add a composite FK from `key_calendar_events(lead_id, contact_id)` to that exact target after an identifier-only mismatch preflight; separate FKs do not prove the pair belongs together.
- Calendar property reads must use the canonical availability observation fields above. Calendar commands may link catalogue properties but cannot reserve or change developer stock.
- Showing Feedback repository checks agent ownership, completed/held showing state and that `ends_at <= clock_timestamp()` before recording feedback. Existing SQL trigger coverage must be verified against these rules; actor binding and time-window checks currently rely on the repository path. Acceptance must test wrong agent, before-end, not-held, not-completed, correction and concurrent retries. Consider equivalent DB guards so direct SQL cannot bypass critical invariants.
- Calendar event/property and feedback history are append-/audit-sensitive; preserve existing trigger and outbox semantics. The feedback outbox dependency is migration 029 plus event-type extension 036, not a generic workflow engine import.

### 11.3 Purchase-only ingress contract and legacy safety

The main `key_leads` schema and read models expose `property`, `interest_type`, `interest`, operational `status` and `qualification_status`; no `request_type` or buyer `request_details` exists. The reviewed manual ingress HTTP adapter accepts `property`, `interestType`, `interest` and caller-supplied `status`; the manual repository persists the legacy interest fields and allows status values including `qualified` and `closed`. Therefore migration 022 alone does not deliver the buyer-only contract.

AP-02 must update the manual form, HTTP allowlist/validation, manual repository, trusted provider/webhook normalization and lead read models together:
- new supported records require `request_type='purchase'`;
- `purchase_purpose` may represent own-use/investment; investment is not a separate pipeline;
- `request_details` contains only approved buyer criteria (location/complex, budget/currency, rooms, area, timing, payment/mortgage and other explicitly approved buyer fields);
- no seller identity, owner mandate, seller-owned property, expected sale price or secondary-market fields;
- `interest_type` and `interest` remain enquiry topic/details and are never repurposed as request direction;
- caller-supplied operational `status` is removed from create payload; server starts new leads at `new` and qualification `pending`;
- legacy records are NULL/unresolved unless purchase meaning is proven by trusted structured source metadata; do not infer from free text, property code, campaign or `interest_type`; rental/unrecognized requests remain manager review.

The current corrected request-data contract document is buyer-only. Older seller/sale paragraphs in the lifecycle contract are historical and superseded by its later owner clarification; they must not be used as implementation requirements.

### 11.4 Commercial outcome representation

Main `key_leads` has no `commercial_outcome` column. Its `status` is operational work status and `qualification_status` is qualification; neither may hold `won`/`lost`. Donor deal lifecycle emits `contract_signed`, requires `signed_at` and manager authorization, permits null attachment evidence, and explicitly avoids changing developer stock. Its status enum has no `won`/`lost` values. The safest current design is a derived commercial outcome in the read model: `won` when a manager-confirmed `contract_signed` event exists; `lost` remains unresolved until its own approved policy/event. Do not create duplicate writable outcome state without explicit approval.

### 11.5 Remaining AP-01 acceptance blockers after this pass

1. Owner approval of availability freshness policy (or explicit manual-reconfirmation-only first-release behavior).
2. Canonical catalogue SQL CHECK constraints for availability/price checked timestamps.
3. Calendar composite lead/contact FK and direct-SQL vs repository showing-feedback integrity boundary.
4. Purchase-only request_type preflight and AP-02 ingress/read-model contract; no seller-side fields.
5. Derived `won` read-model contract and deferred `lost` policy; no write to operational `key_leads.status`.
6. Disposable PostgreSQL, exact migration ledger/history and executable test path remain unavailable; no migration is approved to execute.

This section records static source inspection only. No code, SQL, database, test or deployment changes were made.


**Showing-feedback trigger precision:** migration 063's insert trigger enforces showing + completed + held, and its event-update trigger prevents later invalidation (including moving `ends_at` into the future). The insert trigger does not itself check the end-time condition, and neither trigger binds feedback `actor_id` to `responsible_agent_id`. Those two invariants currently rely on the repository path; direct-SQL bypass must be explicitly tested or blocked by additional database guards.


## 12. AP-01 second-pass SQL dependency and integrity review (static, 2026-12-13)

This pass inspected the exact donor SQL blobs listed in §4 and the corresponding main foundation files. It remains source review only; no PostgreSQL parser/runtime was available.

### 12.1 Per-migration dependency and disposition

| Canonical ID | Exact dependency / static finding | Disposition before allowlist approval |
|---|---|---|
| 021 queue | Uses gen_random_uuid(); main 001 enables pgcrypto. Queue and attempts are self-contained; attempts cascade with job deletion. Queue state is not notification delivery. | Keep, with queue worker/provider explicitly outside this migration's claim. |
| 022 purchase type | No donor SQL. Main 001 has no request discriminator. Buyer requirement rows must be restricted to leads whose request type is purchase. | Author a new bounded migration; include legacy inventory/preflight, nullable unresolved history, new-lead purchase-only invariant, and a DB/API boundary preventing non-purchase requirements. |
| 023 catalogue | Requires main key_users; all three catalogue tables are internally FK-linked. Repository clears checked-at when availability becomes unknown and requires checked-at for non-unknown availability and non-null price. SQL lacks those cross-field checks. | Keep only as a rewritten canonical migration with availability/price timestamp CHECK constraints matching repository behavior. No property status column. |
| 024 buyer requirements | Requires main key_leads/key_users and 023 key_properties. One requirement per lead; shortlist points to catalogue property. property_type defaults to apartment and is not proof of explicit intent. | Keep; pair with 034's property_type_explicit DEFAULT false. Add purchase-only lead guard in API and database boundary. |
| 025 booking references | Requires 023 composite property key and main 011 key_deals. key_properties(id,project_id) unique and two deal constraints are added without existence guards. New canonical refs are nullable for historical deals. | Keep only after duplicate/partial-reference preflight; add CHECK (property_id IS NULL OR project_id IS NOT NULL) and make constraint creation guarded or guarantee a transactional one-time ledger. Preserve no-stock-mutation semantics. |
| 026 deal lifecycle | Requires main 011 key_deals and key_users. Creates append-only events, seeds one booking_confirmed per existing deal, then installs future insert trigger. Seed uses NOT EXISTS + ON CONFLICT DO NOTHING. | Keep after count/sequence/idempotency preflight; post-migration assert every deal has exactly one initial sequence event. DB currently constrains allowed status values, not the full transition graph; repository must enforce transitions or a DB guard must be added. |
| 027 attachments | No explicit BEGIN/COMMIT. Metadata only; file bytes/storage provider are external. uploaded_by, deleted_by and attachment-audit actor_id are UUIDs without key_users FKs; parent identity is polymorphic and has no FK. | Keep only with migration-runner transaction wrapping and an explicit decision on intentional actor/parent referential gaps. Do not claim file upload/scanning/storage exists from SQL alone. |
| 028 calendar | Requires main leads/contacts/users. Donor has separate lead and contact FKs; it does not prove that the selected contact belongs to the selected lead. Both IDs are NOT NULL. | Rewrite with composite FK (lead_id,contact_id) → key_leads(lead_id,contact_id) using main 009 unique key, after mismatch preflight. |
| 029 outbox | Requires main key_audit_events and 021 queue. source_event_id unique; payload immutable; only delivery handoff fields may transition pending→enqueued. | Keep; preserve narrow outbox only. No generic workflow engine. |
| 030 showing integrity | Requires 028 calendar and main interactions/users. Adds event purpose, responsible agent, attendance outcome, event triple unique key, and interaction→event triple FK. | Keep after historical event preflight; test attendance enum and existing rows. |
| 031 recontact tasks | Requires 030's event triple unique key and main tasks. Drops interaction_id NOT NULL, adds event reference and requires either interaction or event. Existing tasks retain their interaction. | Keep only if no-show recontact is in first release; no fabricated interaction. Verify existing tasks and dependent code tolerate nullable interaction_id. |
| 032 event properties | Requires 023 properties, 028 calendar, and 030 event_purpose. Trigger permits only showing events. | Keep; property links do not reserve inventory. |
| 033 calendar idempotency | Requires 028. No explicit BEGIN/COMMIT; UPDATE/DELETE blocked, but no TRUNCATE guard. | Keep only with transaction wrapping and a BEFORE TRUNCATE guard; prove command result and event commit atomically in repository. |
| 034 matching metadata | Requires 024. property_type_explicit defaults false; JSONPath validation is used for criterion importance. | Keep; pin PostgreSQL >=12 for JSONPath and test constraints on the selected major version. |
| 035 feedback | Requires 032/030 and users. Composite FK ties feedback to the exact event-property link. Insert trigger enforces showing+completed+held; event-update trigger prevents invalidating recorded feedback. Insert trigger does not check end time, and neither DB trigger binds actor_id to responsible_agent_id. Append-only trigger blocks UPDATE/DELETE but not TRUNCATE. | Keep only with truncate protection and explicit DB-vs-repository boundary decision for actor/end-time checks. API must verify responsible agent and ended showing. |
| 036 outbox event types | Requires 029. Drops/recreates two checks to allow property feedback event types. | Keep after preflight of existing outbox event types/entity pairs; retain every currently valid type in replacement checks. |
| 037 feedback index | Requires 035 only; index-only migration. | Keep. Confirm index columns/order against actual buyer history query before execution. |
| 038 lifecycle alignment | Requires 026 and 027. Adds optional attachment FK and signed timestamp; replaces status constraints. to_status/from_status constraints validate historical rows; signed-evidence check is NOT VALID (enforces new/updated rows but does not validate all history). | Keep after status-value preflight; decide whether historical signed events are intentionally grandfathered or need a controlled validation/backfill. |
| 039 evidence retention | Requires 027 and 038. Locks identity, bytes hash, scan result and availability for attachments referenced by signed-contract events; blocks deletion. | Keep; test concurrent attachment update vs signed-event insertion and retain the same-deal optional-evidence rule. |
| 040 evidence validation | Requires 027/038 and main key_users. On insert, requires active manager actor; optional attachment must be clean, available, hashed, scanned and attached to same deal. Uses row locks. | Keep; no mandatory attachment, no mandatory developer booking URL/document. |

### 12.2 Cross-migration findings

1. **Canonical calendar lead/contact pair:** adding the composite FK to 028 is safe only after preflight confirms every existing event's (lead_id, contact_id) pair exists in key_leads. The donor's two independent FKs do not prove the pair. Main 009 is the canonical referenced unique key.
2. **Booking pair consistency:** 025's composite property FK uses PostgreSQL's default MATCH SIMPLE; if property_id is non-null while project_id is null, the composite FK does not reject the row. Add the explicit property-requires-project CHECK. A project-only booking may remain valid if the owner accepts it.
3. **Buyer-only requirement integrity:** 024 currently permits a requirement for any lead. Once 022 exists, AP-02 must restrict requirement creation to request_type='purchase' in the repository and decide whether a DB trigger should make the invariant unbypassable. Rental/unknown records remain unresolved and must not receive a buyer requirement by default.
4. **Append-only means TRUNCATE too:** 035 feedback and 033 calendar idempotency block row UPDATE/DELETE but have no statement-level TRUNCATE guard. Add guards before accepting either as immutable history. 026 lifecycle, 023 property history/catalog commands, 027 attachment audit and 029 outbox already include truncate protection in their selected donor SQL.
5. **Transition graph:** 026/071 constrain the set of lifecycle status values, not every allowed from_status → to_status edge or sequence progression. The repository currently owns transition checks. Acceptance must prove transactional sequence locking, retry behavior, manager-only contract_signed, and no invalid direct route; consider a DB guard if direct SQL is in threat scope.
6. **Migration transaction contract:** 027 and 033 lack explicit transaction wrappers. The canonical runner must wrap each migration and record its ledger row/checksum atomically, or the files must be rewritten to self-wrap. Do not run these as partially committed scripts.
7. **Rerun semantics:** 025 has unguarded unique/FK constraints and is not safely rerunnable. Other IF NOT EXISTS table/index statements do not prove that a pre-existing same-name object has the expected definition. The migration ledger must be strict one-time execution with checksums; no "rerun until green" policy.
8. **PostgreSQL floor:** migration 034 uses JSONPath (jsonb_path_exists), requiring PostgreSQL 12 or later. Pin the exact major version before fresh-install/upgrade tests. Main 001 enables pgcrypto, which supplies the existing UUID-generation dependency.
9. **Outbox event constraint replacement:** 036 drops the existing checks before adding expanded checks. Preflight all current event_type/entity_type pairs; the replacement list must preserve the existing lead, interaction and task event types and reject unexpected history.
10. **Optional evidence is distinct from booking confirmation:** 038–040 apply only to signed-contract evidence. The owner-approved developer booking confirmation remains recordable without URL or uploaded document.

### 12.3 Revised acceptance work remaining

- Author migration 022 and rewritten 023/025/028 plus narrowly hardened 033/035; keep original donor blobs immutable and record new canonical blob SHAs only after review.
- Decide whether 031 no-show recontact task is in first-release acceptance or a later operational increment; if deferred, remove it from the first-release executable allowlist while retaining its source as a later option.
- Complete data preflights: existing calendar lead/contact mismatches; deal property/project partial pairs; lifecycle seed coverage/status values; attachment actor references; existing outbox event/entity pairs; and all historical request intent.
- Decide direct-SQL enforcement for showing actor/end-time and lifecycle transition graph.
- Define strict migration ledger semantics: file checksum, applied timestamp, runner version, PostgreSQL version, transaction and failure recovery. Existing applied history remains unknown.
- Run no SQL until a disposable PostgreSQL instance and explicit owner approval are available.

**Second-pass disposition:** static dependency review materially advanced, but final allowlist is still **DRAFT / NOT APPROVED**. No migration, application code, API, UI, database or production data was changed.


## 13. Migration-runner boundary and canonical execution contract (static, 2026-12-13)

### 13.1 What exists today — two distinct mechanisms

**Event Core candidate**
- apps/event-core/server/package.json exposes test:postgres / test:postgres:safe as scripts/run-postgres16-acceptance.mjs.
- That script validates a disposable PostgreSQL 16 target before starting tests/postgres-acceptance.mjs.
- The acceptance test reads individual SQL files and applies them explicitly in test code. It does not discover migrations through a production-style manifest, record applied migration identities/checksums in a canonical schema history, or provide an upgrade runner.
- The current test sequence deliberately executes selected files twice (including 010–020) to exercise some repeat behavior. This is test code, not proof that all main and donor migrations form one safe rerunnable chain.
- The Event Core server package has no db:migrate command in its inspected package scripts. No Event Core migration runner/manifest was found in the inspected server path.

**Local Admin candidate**
- apps/local-admin/scripts/migrate-postgres.mjs is a separate runner for apps/local-admin/docs/db/migrations; it must not be mistaken for an Event Core SQL runner.
- It uses a session advisory lock, per-file transaction, checksum verification and an atomic history insert in the same transaction. It fails on NULL/changed checksums.
- Its target safety is weaker than the Event Core PostgreSQL acceptance wrapper: the runner itself checks only KEY_ALLOW_INTERNAL_MIGRATIONS=1 and presence of KEY_DATABASE_URL; loopback/database-name validation lives in run-postgres-acceptance.sh, not in the migrator. Therefore the migrator must not be reused or exposed as an Event Core/deployment command without moving target validation ahead of the first database connection and independently testing the refusal path.
- Its checksum/history contract is useful as a reference only. Its migration directory and schema are unrelated to the Event Core server/sql chain.

### 13.2 Required Event Core runner contract — design proposal, not implementation

1. **Explicit immutable manifest:** exact ordered list of canonical migration IDs, filenames, SHA-256 checksums, dependencies and PostgreSQL floor. No wildcard *.sql discovery. Manual preflight/diagnostic scripts are a separate non-executable class.
2. **Target guard before connection:** reject absent/invalid URL, non-PostgreSQL protocol, non-loopback host, non-dedicated disposable database, wrong PostgreSQL major and any unapproved environment before opening a database socket. No bypass through a generic ALLOW_INTERNAL flag. Destructive acceptance must remain a separate command with its own independently tested guard.
3. **Serialized execution:** acquire a transaction-scoped or session advisory lock before reading/applying migration history; reject concurrent migrators.
4. **Per-migration atomicity:** apply exactly one migration and insert its history row/checksum in the same transaction. On any DDL or history insert failure, rollback both. Selected migrations must not use non-transactional DDL unless separately designed.
5. **Fail-closed history:** reject unknown applied IDs, missing manifest entries, out-of-order dependencies, NULL checksums, changed checksums, duplicate IDs, gaps where dependencies require them, and unrecognized same-prefix SQL files. Never infer historical application from file presence or today's checksum.
6. **Fresh and upgrade modes:** fresh install starts from empty dedicated schema and applies the full explicit manifest. Upgrade starts from a known, documented baseline with independently verified history and preflight; unknown history is not auto-adopted.
7. **Post-apply assertions:** verify required relations, columns, constraints, indexes, trigger definitions, expected lifecycle seed coverage and immutable-history protections. Verify rollback of both migration DDL and history-row failure.
8. **Evidence:** record PostgreSQL server version, manifest revision, runner revision, migration checksum, applied timestamp and sanitized result for each migration. No client data or secrets in logs.

### 13.3 Version and acceptance target

The Event Core acceptance wrapper and live-target assertion are explicitly PostgreSQL 16-oriented (run-postgres16-acceptance.mjs, postgres-test-safety.mjs). Therefore use **PostgreSQL 16 as the AP-01 test target** unless a separate owner-approved architecture decision changes the platform. Migration 034's JSONPath use is compatible with that target. The minimum-version statement PostgreSQL 12+ is a syntax floor, not the chosen project target.

### 13.4 AP-01 consequence

AP-01 cannot pass merely by running the existing Local Admin migrator or the current Event Core acceptance script. Before any migration execution, the project needs an Event Core-specific explicit manifest/runner contract, target guard, baseline/upgrade history strategy and fresh-install + upgrade acceptance. The Local Admin runner may inform the implementation but is not the canonical Event Core execution path.

**Runner review disposition:** no runner implementation was changed or executed. The existing Event Core PostgreSQL 16 script is an acceptance harness; the Local Admin migrator is a separate draft tool with a target-guard gap. AP-01 remains **PREPARATION IN PROGRESS / EXECUTION BLOCKED**.


## 14. Owner decision register before final allowlist (2026-12-13)

The items below are genuine product/security-policy choices, not facts that can be inferred from donor SQL. The suggested defaults are conservative recommendations only; none is silently approved by this document.

| Decision | Why it matters | Conservative default recommendation | Status |
|---|---|---|---|
| Include migration 031 no-show recontact tasks in first-release acceptance? | It changes task schema by making interaction_id nullable and adds an event-linked recontact path. | Defer from the first executable allowlist; preserve as a later operational increment unless no-show follow-up is explicitly required for the initial 10-person agency. | OWNER DECISION REQUIRED |
| Enforce showing feedback actor/end-time at DB boundary as well as API? | Donor triggers do not bind feedback actor_id to the event's responsible_agent_id and do not enforce ends_at <= clock_timestamp() on insert. | Enforce both at DB and API; keep API checks for clear errors and DB checks against alternate write paths. | OWNER DECISION REQUIRED |
| Enforce the full deal lifecycle transition graph at DB boundary? | Donor SQL constrains status values but does not independently guarantee every allowed transition edge/sequence. | Enforce transition legality and monotonic sequence in the transactional repository and DB boundary; contract_signed remains manager-only. | OWNER DECISION REQUIRED |
| Add actor foreign keys for attachment metadata/audit? | 027 has uploaded_by/deleted_by/audit actor UUIDs without key_users FKs; this may preserve history after user deletion but weakens referential integrity. | Prefer key_users FK with RESTRICT/soft-deactivation semantics if user rows are retained; do not cascade-delete audit history. | OWNER DECISION REQUIRED |
| Validate historical signed-contract evidence rows after 038? | 038 uses NOT VALID for the signed-evidence check, grandfathering existing rows until explicit validation. | Run a read-only count/preflight, remediate or explicitly grandfather legacy exceptions, then validate before production acceptance. | OWNER DECISION REQUIRED |
| Set numeric availability freshness threshold? | Catalogue stores last-reported timestamps, but no business-approved SLA exists. | Do not invent a threshold; keep stale/missing as unknown and require manual/developer reconfirmation before client promise. | OWNER DECISION REQUIRED |
| Permit project-only booking/deal references? | 025 allows nullable property/project refs; composite FK alone does not require property_id to have project_id. | Require property_id → project_id consistency; do not infer whether a project-only booking is a valid business case until the booking contract is approved. | OWNER DECISION REQUIRED |

Technical preflights that do not require a product choice remain mandatory: existing calendar lead/contact pair mismatches; partial deal property/project pairs; lifecycle seed coverage and sequence collisions; attachment actor orphan inventory; existing outbox event/entity pairs; historical request intent; and all historical status values before 038/036 constraint replacement.

No choice above authorizes SQL/source changes. The final executable allowlist remains DRAFT / NOT APPROVED until decisions, runner design, and PostgreSQL 16 fresh-install + known-baseline upgrade evidence are complete.


## 15. Canonical migration manifest inventory — source identity freeze (2026-12-13)

This is a **review inventory**, not an executable manifest. It freezes the exact donor source identity observed during this pass. The 40-character values below are Git blob object SHAs returned by GitHub; they are **not** SHA-256 content digests. The future runner must calculate and store SHA-256 over the exact canonical file bytes after any approved rewrite. No rewritten canonical SQL file exists yet.

Source root for every donor row:
candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/

| Canonical ID / proposed filename | Donor ref + original filename | Git blob SHA | Depends on | Current disposition |
|---|---|---|---|---|
| 021_background_job_queue.sql | feature/key-os-phase2-won-milestone-ui / 020_background_job_queue.sql | 7eae5a2488302e8934149167a331995b23e8e68b | main 001 (pgcrypto; UUID generation) | Candidate; queue only |
| 022_lead_request_type_purchase.sql | New bounded migration; no donor | — | main 001 (key_leads); AP-02 ingress contract | Must author; nullable legacy intent, purchase-only new ingress, unresolved history |
| 023_real_estate_catalog.sql | integration/pr145-phase-a-extraction-2026-12-13 / 020_real_estate_catalog.sql | 59950697b33a21506aa7958b27e7b0087cad40a5 | main 003 users | Rewrite with availability/price timestamp CHECKs; no property status |
| 024_buyer_matching.sql | feature/key-os-phase2-won-milestone-ui / 024_buyer_matching.sql | c6ac91a6ac0ca85110846e6faf9469545f0f96c5 | 022, 023, main 001 leads + main 003 users | Candidate; enforce purchase-only requirements |
| 025_canonical_booking_inventory.sql | feature/key-os-phase2-won-milestone-ui / 025_canonical_booking_inventory.sql | 5978c1fb3947f0e4b88bd78dd43178773458dd52 | 023, main 011 (key_deals), main 005 (key_audit_events) | Rewrite; partial pair CHECK + guarded/ledger-controlled constraints |
| 026_deal_lifecycle.sql | feature/key-os-phase2-won-milestone-ui / 026_deal_lifecycle.sql | 95c6257dd86467d82b0a0742c07f4fc0d21e441f | main 011 deals + main 003 users | Candidate after seed/sequence preflight and transition-boundary decision |
| 027_crm_attachments.sql | feature/key-os-phase2-won-milestone-ui / 034_crm_attachments.sql | f11f66be91628d5506c7f4c7d642a583cf5db617 | migration runner transaction; optional main 003 users FK if approved | Candidate; metadata only; actor FK decision open |
| 028_crm_calendar_events.sql | feature/key-os-phase2-won-milestone-ui / 035_crm_calendar_events.sql | 9d44fcc7fa3091643a05eeb85725ce6e0aa27538 | main 001 leads/contacts + main 003 users + main 009 composite key | Rewrite with lead/contact pair FK |
| 029_workflow_trigger_outbox.sql | feature/key-os-phase2-won-milestone-ui / 040_workflow_trigger_outbox.sql | ad9cec1959c6d1b89892a55f0705e60740e45ea3 | 021 + main 005 audit events | Candidate; narrow outbox only |
| 030_crm_showing_integrity.sql | feature/key-os-phase2-won-milestone-ui / 054_crm_showing_integrity.sql | 19a9b3c65a323b7cd9d4f287bfbd8fad9073aa13 | 028 + main 003 interactions/users | Candidate after historical event preflight |
| 031_crm_showing_recontact_tasks.sql | feature/key-os-phase2-won-milestone-ui / 055_crm_showing_recontact_tasks.sql | ffd40e8d72af6fd2d3fd0ec2373bb7987ea010a5 | 030 + main 003 tasks | Defer from first executable allowlist pending owner scope decision |
| 032_calendar_event_properties.sql | feature/key-os-phase2-won-milestone-ui / 057_calendar_event_properties.sql | fc2f5b27aa3656a2f8fa735e0f23b23f424f2000 | 023, 028, 030 + main 003 (key_users) | Candidate; showing-only property link |
| 033_calendar_event_command_idempotency.sql | feature/key-os-phase2-won-milestone-ui / 074_calendar_event_command_idempotency.sql | 19c3725477c487f8de41119d96e696bd7365c7ae | 028 + main 003 (key_users) + runner transaction | Harden with TRUNCATE guard; command/event atomicity required |
| 034_buyer_matching_v2_requirement_metadata.sql | feature/key-os-phase2-won-milestone-ui / 062_buyer_matching_v2_requirement_metadata.sql | 4f374e1574bd84533d62a5744713ece39407598d | 024; PostgreSQL 16 target | Candidate; JSONPath supported on PG16 |
| 035_calendar_event_property_feedback.sql | feature/key-os-phase2-won-milestone-ui / 063_calendar_event_property_feedback.sql | f5057986d446ac21b65d7931ec516d134e3605fe | 030, 032, main 003 users | Harden with TRUNCATE guard and approved actor/end-time enforcement |
| 036_workflow_outbox_property_feedback_events.sql | feature/key-os-phase2-won-milestone-ui / 064_workflow_outbox_property_feedback_events.sql | 55d73b4834fdd5131a63df78299230848d6e547f | 029, 035 | Candidate after existing event/entity type preflight |
| 037_buyer_feedback_history_lookup_index.sql | feature/key-os-phase2-won-milestone-ui / 065_buyer_feedback_history_lookup_index.sql | 1643780b2a449f855909fede0fd5b246df7daf7a | 035 | Candidate; verify against actual history query |
| 038_deal_lifecycle_schema_alignment.sql | feature/key-os-phase2-won-milestone-ui / 071_deal_lifecycle_schema_alignment.sql | 457588ba0018e3a296f5e926aff0b56dff38443f | 026, 027 | Candidate after legacy status/evidence preflight |
| 039_signed_contract_evidence_attachment_retention.sql | feature/key-os-phase2-won-milestone-ui / 072_signed_contract_evidence_attachment_retention.sql | 67aacc34162cc8372ff59082d3e24c9d7bf7b4b8 | 027, 038 | Candidate; concurrency and same-deal checks required |
| 040_signed_contract_evidence_database_validation.sql | feature/key-os-phase2-won-milestone-ui / 073_signed_contract_evidence_database_validation.sql | 711832e0f696c7b7ac4fc16b08d516cd553f3e99 | 027, 038, main 003 users | Candidate; optional attachment, active manager actor |

### 15.1 Main foundation identities observed

These are source identity anchors, not a complete historical migration ledger:

| Main path | Git blob SHA | Role |
|---|---|---|
| apps/event-core/server/sql/001_init.sql | 6df653ed637988a958fd6bd32c424352bd6d041a | Contacts, leads and pgcrypto |
| apps/event-core/server/sql/003_crm_interactions_tasks.sql | 33825e2a58b0bf981c07738594f48c396a1a7b11 | Users, interactions and tasks |
| apps/event-core/server/sql/004_responsible_user_fk.sql | 70dde8109e95cff5bed7988ede8aad48f3484051 | Adds lead responsible_user_id FK to key_users; requires 003 |
| apps/event-core/server/sql/005_crm_audit_events.sql | 710f24bd2c2d03ebefea3d344e746d7ff7f4e053 | Audit events; source header requires 003 and 004 |
| apps/event-core/server/sql/009_relational_integrity_constraints.sql | 9486a7fd132aa46a8444619d1f8a1755661779a8 | Lead/contact composite unique key |
| apps/event-core/server/sql/011_crm_deals.sql | 8271dd030ae3be4aa3e98e179db6f6474349e778 | Deals foundation |
| apps/event-core/server/sql/020_crm_history_integrity.sql | 108b6a9093484faa57f4425def04396ae3b82da6 | Existing main history integrity; preserve untouched |

### 15.2 Important interpretation

- Canonical IDs 021–040 are proposed new identities; donor filenames/IDs are retained only as provenance.
- 022 is custom and mandatory for the purchase-only CRM contract; historical rows without unambiguous intent remain unresolved, not backfilled to purchase.
- 031 is not approved for first release. Its place in the numbered inventory is reserved provenance only; if deferred, the executable manifest must omit it and explicitly declare 032's dependency unaffected (032 depends on 023/028/030, not 031).
- 023, 025, 028, 033 and 035 require rewritten SQL before inclusion. Other "candidate" rows are not approved merely because a donor blob SHA is known.
- The final manifest must pin both Git provenance and SHA-256 of the rewritten canonical bytes. The Git blob SHA alone is not the runner checksum.
- The main baseline must be pinned to an exact commit and its actual applied migration history independently verified. File inventory or current branch contents cannot prove which migrations a deployed database has already applied.

**Manifest inventory disposition:** all 20 proposed identity slots have been reconciled to source provenance or explicitly marked custom. This closes the *inventory* task only. The executable allowlist remains DRAFT / NOT APPROVED; no SQL was created, modified, applied or tested.


### 15.3 Main dependency correction and additional foundation anchors

A final direct DDL pass confirmed the exact main dependency split: main 001 creates contacts/leads; main 003 creates users/interactions/tasks; main 005 creates audit events; main 009 creates the composite lead/contact unique key; main 011 creates deals. Earlier shorthand that attributed users to 001 was imprecise and is superseded by the corrected dependency descriptions in §15.

Additional exact main source identities:
| Main path | Git blob SHA | Role |
|---|---|---|
| apps/event-core/server/sql/003_crm_interactions_tasks.sql | 33825e2a58b0bf981c07738594f48c396a1a7b11 | Users, interactions and tasks |
| apps/event-core/server/sql/005_crm_audit_events.sql | 710f24bd2c2d03ebefea3d344e746d7ff7f4e053 | Audit events referenced by narrow outbox |

The corrected dependency graph is acyclic. In particular 029 depends on 021 and main 005; 031 depends on 030 and main 003 but remains deferred; 032 does not depend on 031; 035 depends on 030/032 and main 003; 036 depends on 029/035. The first-release graph can omit 031 without breaking 032–040.

Inventory row count is 20 (IDs 021 through 040 inclusive). Migration 040 is the final row; no 041 slot is implied.

### 15.3 Dependency graph reconciliation against actual main foundation tables (2026-12-13)

A direct review of the main SQL files corrected the earlier shorthand dependencies. The foundation is split across distinct migrations:

| Main migration | Confirmed objects | Relevant downstream use |
|---|---|---|
| 001_init.sql | pgcrypto, key_contacts, key_leads, key_lead_events | 021 UUID generation; 022 request_type column; 024 lead FK; 028 lead/contact references |
| 003_crm_interactions_tasks.sql | key_users, key_interactions, key_tasks | 023 catalog actors; 024 matching actors; 026 lifecycle actors; 028 calendar actors; 030 showing integrity; 031 task extension; 032/033/035/040 actor references |
| 005_crm_audit_events.sql | key_audit_events (actor FK to key_users) | 025 deal audit insert path; 029 workflow outbox source event |
| 009_relational_integrity_constraints.sql | key_leads(lead_id,contact_id) unique + composite interaction/task FKs | 028 calendar pair integrity target; 030 interaction/event integrity |
| 011_crm_deals.sql | key_deals, immutable deal insert audit trigger | 025 inventory refs and audit-function replacement; 026 lifecycle events |
| 020_crm_history_integrity.sql | existing history FKs and task-assignment integrity | Preserve unchanged; do not treat as donor migration |

**Corrected dependency edges (object-level):**
- 021 → 001 (pgcrypto only; no key_users FK).
- 022 → 001 (key_leads).
- 023 → 003 (key_users) and 005 (key_audit_events), because catalogue writes append to the canonical CRM audit stream.
- 024 → 001 (key_leads), 003 (key_users), 023 (key_properties), 022 (purchase request contract).
- 025 → 011 (key_deals), 023 (key_properties/key_projects), 005 (key_audit_events); 011 itself requires 003/005/009.
- 026 → 011 (key_deals), 003 (key_users).
- 027 → no hard FK to key_users in donor DDL; actor UUID retention policy remains an explicit decision.
- 028 → 001 (leads/contacts), 003 (users), 009 (lead/contact composite uniqueness).
- 029 → 021 (background jobs), 005 (audit events); 005 requires 003 and 004.
- 030 → 028 (calendar events), 003 (users/interactions), 009 (lead/contact pair integrity).
- 031 → 030 (calendar event FK), 003 (tasks); deferred from first-release allowlist unless owner includes it.
- 032 → 023 (properties), 028 (events), 003 (linked_by user).
- 033 → 028 (calendar events), 003 (actor user).
- 034 → 024 (buyer requirements).
- 035 → 030 (showing integrity), 032 (event-property relation), 003 (actor user).
- 036 → 029 (outbox), 035 (feedback event types).
- 037 → 035 (feedback lookup index).
- 038 → 026 (lifecycle events), 027 (attachments).
- 039 → 027 (attachments), 038 (signed-contract lifecycle evidence).
- 040 → 027/038 (evidence attachment/lifecycle) and 003 (manager actor lookup).

**Important:** main migrations 004 and 005 are mandatory foundation anchors omitted from the earlier abbreviated table: 005 explicitly documents that it must follow 003 and 004. Migration 011 also depends on 005 because its deal-insert trigger writes to key_audit_events. key_users is created in 003, not 001. The manifest dependency graph is now corrected at the table/object level. Migration 031 remains optional/deferred and is not a dependency of 032–040; it must not be pulled into the executable set implicitly.

This graph is still a static DDL review. It does not prove that the target database actually applied the main migrations in this order; the deployed database's migration history remains a separate required input.

### 15.4 Main-chain prerequisite correction: 004/005/011 ordering (2026-12-13)

Inspection of the SQL headers and DDL adds an explicit prerequisite chain that the abbreviated graph did not capture:

- 003 creates key_users, key_interactions and key_tasks.
- 004 adds key_leads.responsible_user_id and its FK to key_users; it requires 003.
- 005 creates key_audit_events and its own header explicitly says apply only after 003 and 004.
- 009 creates the lead/contact composite uniqueness and interaction/task integrity constraints.
- 011 creates key_deals, references key_users and the 009 lead/contact key, and installs a deal-insert trigger that inserts into key_audit_events; therefore 011 requires 003, 005 and 009.
- 020 is the existing protected main history-integrity migration and remains untouched.

For a fresh-install baseline, the canonical 021–040 sequence must begin only after the approved existing main chain has completed through 020. For an upgrade, the actual applied history and checksums for the existing main chain must be independently verified; a current file snapshot is not proof of database state.

Corrected foundation order for the relevant main objects: 001 → 003 → 004 → 005 → 009 → 011 → 020. This is a dependency summary for the inspected files, not a substitute for verifying every intervening main migration and the target database ledger.

### 15.5 Transaction-boundary reconciliation across donor SQL (2026-12-13)

Static review of the 19 donor SQL files shows that 034_crm_attachments.sql and 074_calendar_event_command_idempotency.sql have no explicit BEGIN/COMMIT boundary. The other 17 donor files contain BEGIN/COMMIT (comments may precede BEGIN). This is not a reason to run 034/074 outside a transaction: the canonical runner must own the transaction for every migration.

**Atomicity rule for the canonical format:** canonical migration SQL must not issue its own transaction-control statements. The Event Core runner opens one transaction, executes the complete canonical SQL body, inserts the migration ID + SHA-256 + manifest revision into migration history, and commits once. If either DDL or history insertion fails, it rolls back both. Therefore donor BEGIN/COMMIT wrappers must be removed when producing canonical files; 034/074 must be included in the same runner-owned transaction rather than treated as special autocommit migrations.

Static donor transaction inventory:

| Canonical slot | Donor file | Donor transaction boundary | Required canonical treatment |
|---|---|---|---|
| 021 | 020_background_job_queue.sql | BEGIN/COMMIT | Strip donor wrapper; runner-owned transaction |
| 023 | 020_real_estate_catalog.sql | BEGIN/COMMIT | Strip donor wrapper; add timestamp CHECKs |
| 024 | 024_buyer_matching.sql | BEGIN/COMMIT | Strip donor wrapper; runner-owned transaction |
| 025 | 025_canonical_booking_inventory.sql | BEGIN/COMMIT | Strip wrapper; rewrite unguarded constraints and add preflight |
| 026 | 026_deal_lifecycle.sql | BEGIN/COMMIT | Strip wrapper; preflight seed/sequence collisions |
| 027 | 034_crm_attachments.sql | No explicit wrapper | Runner must wrap entire file |
| 028 | 035_crm_calendar_events.sql | BEGIN/COMMIT | Strip wrapper; add composite lead/contact FK |
| 029 | 040_workflow_trigger_outbox.sql | BEGIN/COMMIT | Strip wrapper; runner-owned transaction |
| 030 | 054_crm_showing_integrity.sql | BEGIN/COMMIT | Strip wrapper; preflight legacy rows and approved DB guards |
| 031 | 055_crm_showing_recontact_tasks.sql | BEGIN/COMMIT | Strip wrapper; optional/deferred scope |
| 032 | 057_calendar_event_properties.sql | BEGIN/COMMIT | Strip wrapper; runner-owned transaction |
| 033 | 074_calendar_event_command_idempotency.sql | No explicit wrapper | Runner must wrap entire file; add TRUNCATE guard |
| 034 | 062_buyer_matching_v2_requirement_metadata.sql | BEGIN/COMMIT | Strip wrapper; test JSONPath on PostgreSQL 16 |
| 035 | 063_calendar_event_property_feedback.sql | BEGIN/COMMIT | Strip wrapper; add approved actor/end-time enforcement and TRUNCATE guard |
| 036 | 064_workflow_outbox_property_feedback_events.sql | BEGIN/COMMIT | Strip wrapper; preflight current event/entity type rows |
| 037 | 065_buyer_feedback_history_lookup_index.sql | BEGIN/COMMIT | Strip wrapper; validate query/index fit |
| 038 | 071_deal_lifecycle_schema_alignment.sql | BEGIN/COMMIT | Strip wrapper; preflight legacy status/evidence; NOT VALID needs explicit disposition |
| 039 | 072_signed_contract_evidence_attachment_retention.sql | BEGIN/COMMIT | Strip wrapper; test concurrency/locking and same-deal relation |
| 040 | 073_signed_contract_evidence_database_validation.sql | BEGIN/COMMIT | Strip wrapper; verify active manager actor rule |

**Additional non-rerun safety:** donor 025 adds unique/FK constraints without existence guards; it must not be made rerunnable by blindly swallowing duplicate-object errors. The runner's immutable ledger prevents a legitimate second application; fresh/upgrade preflight must prove whether the migration is absent or already applied. Donor 026 seeds lifecycle events for existing deals; preflight must detect existing lifecycle rows and sequence collisions before any seed write. These are explicit rewrite/acceptance gates.

All findings are static. No SQL rewrite, runner change, database execution or PostgreSQL test occurred.

### 15.6 Append-only and TRUNCATE boundary review (2026-12-13)

Static trigger review focused on records described as immutable/append-only:

| Table / migration | Donor protection observed | Gap / acceptance action |
|---|---|---|
| key_property_history / 023 | UPDATE/DELETE blocked; TRUNCATE blocked | No identified gap in this narrow boundary |
| key_catalog_commands / 023 | command idempotency guard; TRUNCATE blocked | Verify intended mutable handoff fields and concurrency in command repository |
| key_deal_lifecycle_events / 026 | UPDATE/DELETE blocked; TRUNCATE blocked | Seed migration 026 must preserve append-only semantics and preflight duplicates |
| key_crm_attachment_audit / 027 | UPDATE/DELETE blocked; TRUNCATE blocked | Actor FK policy remains open |
| key_workflow_trigger_outbox / 029 | payload immutable; DELETE/TRUNCATE blocked; delivery metadata selectively mutable | Confirm the mutable handoff columns are exactly those used by dispatcher and no client payload can be rewritten |
| key_calendar_event_command_idempotency / 033 | UPDATE/DELETE blocked | **No TRUNCATE guard**; add one in canonical rewrite and test direct TRUNCATE refusal |
| key_calendar_event_property_feedback / 035 | UPDATE/DELETE blocked; insert requires held showing/property relation | **No TRUNCATE guard**; add one in canonical rewrite and test direct TRUNCATE refusal. Existing insert trigger also lacks DB-level actor-to-responsible-agent binding and end-time check, as recorded earlier |
| key_calendar_event_properties / 032 | INSERT guard requires showing event; no update/delete/truncate guards in donor | Decide whether event-property links are mutable before feedback; once feedback exists FK restricts referenced pair changes/deletes. Add explicit permissions/guard policy before release |
| key_calendar_events / 028 | No dedicated truncate guard in donor base table | Calendar events are operationally mutable, not append-only; require explicit app-role TRUNCATE denial and test FK/cascade refusal. Do not silently call the table immutable |

**Boundary principle:** append-only means INSERT is the only permitted row mutation and must be enforced for UPDATE, DELETE and TRUNCATE. A row trigger for UPDATE/DELETE does not protect against TRUNCATE. For mutable operational tables, prefer least-privilege grants (no TRUNCATE for application roles) and narrowly defined commands; do not invent append-only semantics.

Canonical rewrites 033 and 035 must add database-level TRUNCATE guards to match their append-only contracts. 032 and 028 need an explicit permission/relationship mutability decision and tests. No SQL or grants were changed in this pass.

### 15.7 Database role separation and least-privilege acceptance (2026-12-13)

Static review of the main foundation SQL and all 19 selected donor SQL files found no `CREATE ROLE`, `GRANT`, `REVOKE` or `ALTER DEFAULT PRIVILEGES` statements. The Event Core server source constructs its application pool from one `DATABASE_URL`; the inspected server entrypoint does not establish a separate migration connection identity. This does not prove that the configured database credential is over-privileged, but its effective grants are not evidenced by repository SQL/source reviewed in AP-01.

The architecture boundary draft already specifies the required separation: a migration/schema-owner role distinct from the runtime application role; runtime role does not own business/audit tables; runtime role receives only necessary SELECT/INSERT/UPDATE privileges; audit/history is append-only to runtime; runtime cannot ALTER/DROP schema, disable triggers or TRUNCATE audit/history; migration credentials are restricted, logged and unavailable to normal API processes. AP-01 must turn that principle into an explicit, testable grant contract before migration acceptance.

**Required canonical runner/application credential split:**
- Event Core migration runner uses a dedicated migration credential with DDL rights only for the reviewed target schema; it is not passed into the HTTP server process.
- Event Core HTTP/API uses a dedicated non-owner runtime credential. It cannot create/alter/drop objects, change ownership, disable triggers, set replication role, or use TRUNCATE on protected or operational tables.
- Do not use a PostgreSQL superuser or schema-owner credential as `DATABASE_URL` for the application. Do not infer safety from a role name; inspect effective role membership, inherited privileges, schema/table/sequence/function privileges and default privileges.
- Grant only table/column/sequence/function permissions required by the accepted repositories. Append-only audit/history/outbox/feedback/idempotency tables permit required INSERT and narrowly required SELECT only; no UPDATE/DELETE/TRUNCATE to runtime. Mutable operational tables receive only explicit column/command-level UPDATE rights; no blanket table-wide grant without field-scope review.
- Any `SECURITY DEFINER` routine must be individually justified, owned by a non-login role, use a fixed safe `search_path`, and have PUBLIC execute revoked. No such routine is assumed by this proposal.

**Mandatory acceptance evidence:** query `current_user`, `session_user`, `pg_roles` membership, `has_table_privilege`/`has_schema_privilege`/`has_sequence_privilege`, and relevant function execute privileges using the exact runtime credential. Prove positive required reads/writes; prove denial of CREATE/ALTER/DROP, trigger disabling, audit/history UPDATE/DELETE/TRUNCATE, protected-calendar TRUNCATE, role escalation and access to unrelated schemas. Run the same denial probes against the migration credential to prove its intended boundary (DDL allowed only where required, no superuser/BYPASSRLS/CREATEROLE/CREATEDB unless separately justified). Test after migrations and after any default-privilege changes.

**Current disposition:** role/grant inventory is MISSING / NOT ACCEPTED.

**Do not conflate two role layers:** `key_users.role` (`agent`/`manager`/`admin`/`operations`) is the employee's application identity and is consumed by D-05 action authorization plus repository record-scope predicates. PostgreSQL's runtime login role is the shared service identity used by the Event Core pool. It is not the employee and must not be changed from client-supplied role/identity fields. Database least privilege constrains the service's maximum capability; it does not replace D-05 per-action authorization or SQL record scoping. Conversely, D-05 alone cannot prevent an over-privileged service credential from issuing direct SQL. Both layers require independent positive/negative tests. The preliminary append-only/mutable table groups in §15.6 are not a complete GRANT script: exact SELECT/INSERT/UPDATE column permissions must be derived from the accepted repository query inventory before any grants are authored. The absence of grants in SQL does not by itself mean PostgreSQL defaults are safe; effective privileges depend on database bootstrap, object owner, default privileges and deployment credential configuration. No role, grant, credential or migration SQL was changed in this pass.

## 16. PR #168 catalogue source reconciliation against current main

Static comparison performed 2026-12-14 using current main `3b90ef0b18a423d914ac7299abc49e129ca44c0e` and PR #168 head `6f4e7ca89b3f8c6de9993a5ac072925e676ea818`.

- PR #168 is 43 commits ahead of its recorded base and current main is 278 commits ahead of its base; current main vs PR head is diverged (43 ahead / 278 behind). GitHub marks it non-mergeable. It is not a direct merge candidate.
- Catalogue repository, catalogue SQL and two catalogue tests are genuinely absent from current main.
- The donor HTTP handler adds catalogue endpoints but also drops the current main task-status PATCH path. The donor UI removes current manager contact masking. The donor auth proxy is an older snapshot. These are concrete regressions, not theoretical conflict risk.
- Donor migration `020_real_estate_catalog.sql` conflicts with the canonical main migration numbering already being reconciled in AP-01. It must be rewritten/renumbered under the canonical manifest, not applied as donor ID 020.
- Therefore import only bounded catalogue capabilities into a new branch from current main. Preserve current task status handling, contact privacy, auth/session behavior and CRM mutation guards.
- The catalogue acceptance slice is not complete until SQL, repository, API, proxy, UI and focused tests operate together. A repository-only import is not a releasable feature.

**Decision:** PR #168 remains a donor/source PR, not a merge target. Its catalogue functionality is the next first-release vertical slice because it directly enables buyer matching against developer-owned supply. Do not broaden this task into generic workflow-engine or PostgreSQL-role redesign.


### 16.1 Catalogue migration dependency correction (2026-12-14)

The catalogue repository's `appendAudit()` writes `key_audit_events`; that table is created by main migration 005, while `key_users` is created by main migration 003. Therefore canonical migration 023 has explicit object dependencies on both 003 and 005. This is a static source dependency correction; it does not approve the executable manifest or authorize applying migration 023.


### 16.2 Owner-directed buyer intake and ordered schema slice — 2026-12-14

The owner reaffirmed the first-release business model: the agency receives buyer purchase requests and works with developer-owned supply. Seller intake, seller inventory and rental workflows are excluded.

The integration branch now carries the ordered schema slice:
- `021_background_job_queue.sql`: canonicalized queue schema from the reviewed donor. It provides durable job/attempt tables only; no worker, provider delivery or reminder SLA is claimed.
- `022_lead_request_type_purchase.sql`: adds nullable `key_leads.request_type` with the only accepted non-null value `purchase`. There is deliberately no historical backfill: without a source-data inventory, legacy/ambiguous rows remain NULL for manager review.
- `023_real_estate_catalog.sql`: developer → project → property catalogue.

The manual CRM intake contract was changed in the same branch:
- Requires `requestType: 'purchase'`; sale/rental/unknown and missing request type are rejected.
- Removes legacy `property` and free-text `interestType` fields from this intake contract.
- Removes caller-controlled operational lead status; new manual leads are created as `status='new'`, with the existing qualification default untouched.
- Scoped agent/manager lead reads now include `request_type`; NULL is displayed as requiring clarification, never silently interpreted as purchase.
- Existing legacy/external ingresses that do not provide a trusted explicit purchase discriminator remain NULL/unresolved. No auto-classification or auto-disqualification is performed.

Source tests were updated for purchase-only ingress, seller/rental rejection, server-owned initial status and request_type projection. These tests have not been executed because the available GitHub Actions jobs did not start and no local Node/PostgreSQL runtime is connected in this work session.

This records the owner's direction for the bounded first-release implementation; it does not authorize applying migrations. The canonical runner/manifest, checksum ledger, preflight and disposable PostgreSQL acceptance gates remain open.


## 17. Migration sequence reconciliation against current main and PR #187 (2026-12-14)

This section records a static delta review. It does not replace the AP-01 proposal with an executable registry and does not authorize SQL edits, migration execution or PR merges.

### 17.1 Exact reviewed snapshots

- Current `main`: `f725d9b932b00126ba36fc9d2db1870830186aaf`.
- Current `main` migration manifest blob: `9656df2ba9514deec38ba4bfa5d6ba17945ec453`.
- PR #187 head reviewed: `ffd6ddba44bc1a86e7724fe30b67b6edb17ff4f3` (stacked on `feat/shortlist-to-showing-handoff`, not directly on `main`).
- PR #187 migration manifest blob: `b90bb7a76868123586f122c01fc96b0a55e9627b`.
- Phase2 donor branch reviewed: `feature/key-os-phase2-won-milestone-ui` at `487d891af7f4a2f28855eb939d4825f7e84194fe`.

The five active main migrations 021–025 are:

| Active ID | Main file | Blob SHA | Confirmed schema purpose |
|---|---|---|---|
| 021 | `021_background_job_queue.sql` | `40c14b10bcf8485a446b4300a7e36cec717b4990` | Durable background job and attempt tables |
| 022 | `022_lead_request_type_purchase.sql` | `ee247e8519dda30ebfc98e2b87255f83ebf9c71d` | Nullable purchase-only lead discriminator; unresolved legacy rows remain NULL |
| 023 | `023_real_estate_catalog.sql` | `d85a834704bb060cba9e57fa787198914e629091` | Developer → project → property catalogue and sourced availability observations |
| 024 | `024_buyer_matching.sql` | `c6ac91a6ac0ca85110846e6faf9469545f0f96c5` | Buyer requirements and property shortlist |
| 025 | `025_buyer_matching_v2_requirement_metadata.sql` | `4f374e1574bd84533d62a5744713ece39407598d` | Explicit property-type intent and criterion-importance metadata |

**Consequence:** the donor `025_canonical_booking_inventory.sql` cannot retain ID 025, and the earlier AP-01 proposal to place Buyer Matching v2 metadata at 034 is stale: that capability is already active as main migration 025. Do not import a second copy or renumber the main migration.

### 17.2 Booking and lifecycle donor provenance

| Donor capability | Original donor file | Blob SHA | Static dependency / behavior |
|---|---|---|---|
| Canonical booking references | `025_canonical_booking_inventory.sql` | `5978c1fb3947f0e4b88bd78dd43178773458dd52` | Main `key_deals` from 011; catalogue `key_projects`/`key_properties` from 023; adds canonical project/property FKs and booking audit payload |
| Append-only deal lifecycle | `026_deal_lifecycle.sql` | `95c6257dd86467d82b0a0742c07f4fc0d21e441f` | Main `key_deals` and `key_users`; creates ordered events and seeds `booking_confirmed` for every existing deal |
| Attachment metadata | `034_crm_attachments.sql` | `f11f66be91628d5506c7f4c7d642a583cf5db617` | Independent private attachment metadata/audit tables; no object storage or malware-scanning service is created by SQL |
| Developer document handoff | `061_deal_developer_document_handoff.sql` | `4779db1aad0e1048caa249931312e43a0b8d088a` | Alters lifecycle status constraints to add requested/received/handed-to-developer milestones |
| Later lifecycle alignment | `071_deal_lifecycle_schema_alignment.sql` | `457588ba0018e3a296f5e926aff0b56dff38443f` | Depends on lifecycle events and attachment table; includes the same document-handoff statuses plus `signed_at` and optional evidence attachment |

The main `011_crm_deals.sql` contract establishes `key_deals.created_by` as NOT NULL and FK-bound to `key_users`. It defines each row as a confirmed booking and protects the booking row against UPDATE, DELETE and TRUNCATE. Therefore the lifecycle seed actor is structurally present for rows created under this schema, but the migration still requires a database preflight for actual row counts, prior lifecycle objects/data and sequence/idempotency conflicts.

### 17.3 Collision-free planning map — proposal only

The following map preserves every active main ID and the already-registered PR #187 calendar/showing IDs. It is a candidate for owner review, not an approved manifest:

| Candidate ID | Capability / source | Disposition |
|---|---|---|
| 021–025 | Current main chain | Preserve exact files and IDs |
| 026 | Canonical booking references, donor 025 | Candidate; rewrite transaction/constraint guards and preflight |
| 027 | Append-only deal lifecycle, donor 026 | Candidate; validate historical deal seed before execution |
| 028 | Private attachment metadata, donor 034 | Candidate only if signed-contract evidence workflow is in scope; runner-owned transaction required |
| 029 | CRM calendar events, PR #187 migration 028 | Candidate renumbering required because 028 is occupied by attachment metadata in this map |
| 030 | Showing integrity, PR #187 migration 030 | Preserve proposed ID |
| 031 | No-show recontact tasks, donor 055 | Deferred; not present in PR #187 active manifest |
| 032 | Calendar event ↔ property links, PR #187 migration 032 | Preserve proposed ID |
| 033 | Calendar command idempotency, PR #187 migration 033 | Preserve proposed ID; add TRUNCATE protection in canonical rewrite |
| 034 | No migration proposed | Do not duplicate Buyer Matching v2 metadata already active as 025 |
| 035 | Per-property showing feedback, PR #187 migration 035 | Preserve proposed ID; add TRUNCATE protection and close actor/time-window DB-boundary review |

The PR #187 manifest currently registers 028, 030, 032, 033 and 035. It cannot be copied unchanged into the proposed map because its 028 is calendar events, while this map assigns 028 to attachment metadata. If attachments are explicitly excluded from the accepted first release, a different map may keep calendar events at 028; do not mix the two alternatives in one manifest.

The narrow PR #187 repositories inspected at its exact head use the calendar event, attendee, property-link, command-idempotency and feedback tables. The showing-feedback repository writes its audit row to `key_audit_events`; it does not call the workflow-trigger outbox repository. The calendar repository also does not call that outbox repository. The outbox repository exists as separate source, but its existence alone does not establish a schema dependency for this PR. Therefore do not insert the proposed outbox migrations 029/036 into this calendar slice without a concrete runtime consumer and approved event-delivery scope.

### 17.4 Donor 061 is not a standalone selected migration

Migration 061 only expands the lifecycle status constraints for document handoff. Later donor migration 071 includes those same handoff statuses and additionally adds signed-contract timestamp and optional attachment-reference semantics. Applying both 061 and 071 would duplicate the same status expansion and constraint replacement. If signed-contract evidence is approved, prepare one canonical lifecycle-alignment migration based on 071 after lifecycle and attachment foundations; do not apply donor 061 as well. If signed-contract evidence is outside the accepted slice, defer both 061 and 071.

The owner-approved booking boundary remains unchanged: a developer-confirmed booking can be recorded without a mandatory document. Optional attachment evidence in the later `contract_signed` milestone is a separate concern.

### 17.5 Required preflight and rewrite gates

1. **Booking references (donor 025):** the donor adds unique/FK constraints without existence guards. Verify the intended constraints are absent before first application and that all referenced catalogue tables/columns exist. Existing `project_ref`/`property_ref` text snapshots cannot be safely converted to canonical IDs by guessing; leave historical canonical IDs NULL unless a separately reviewed deterministic mapping is supplied. No stock, availability or property-history mutation is permitted.
2. **Lifecycle seed (donor 026):** count all existing `key_deals`; verify `created_by` actors exist; verify no incompatible lifecycle table, prior events, duplicate initial idempotency keys or sequence rows exist. Confirm that every existing `key_deals` row truly represents a developer-confirmed booking under the 011 contract before seeding `booking_confirmed`.
3. **Attachments (donor 034):** canonical runner must wrap the full migration in one transaction. The donor actor columns lack FKs to `key_users`; retain or change that policy only through explicit integrity review. SQL creates metadata only, not private object storage, upload authorization or malware scanning.
4. **Calendar (PR #187):** the calendar-event migration (candidate ID 029; donor/PR #187 source ID 028) must retain the composite `(lead_id, contact_id)` FK to main 009's `key_leads_lead_contact_uq`; perform mismatch preflight first. Showing integrity 030, property links 032 and feedback 035 must be tested as one dependent chain against calendar events and catalogue 023. The feedback/command-idempotency append-only claims require UPDATE, DELETE and TRUNCATE denial tests.
5. **Transaction and ledger:** canonical migration runner owns one transaction per migration, including migration-history ID and checksum insertion. Remove donor BEGIN/COMMIT wrappers when producing canonical files. Do not treat `IF NOT EXISTS` as a substitute for a verified applied-history ledger. Fresh-install order and upgrade order must be specified separately.
6. **No inferred database state:** repository file presence, a manifest, or a branch name does not prove that any target database has applied a migration. Obtain actual migration ledger/checksums, PostgreSQL version, backup state and a disposable PostgreSQL acceptance environment before execution.
7. **No implicit inventory authority:** booking and lifecycle writes remain confined to `key_deals`, lifecycle events and deal audit. They must not update `key_properties.external_availability`, `availability_checked_at`, `key_property_history`, or claim to reserve developer inventory.

### 17.6 Current disposition after this reconciliation

| Item | Result |
|---|---|
| Main 021–025 exact identity and purpose | **STATICALLY VERIFIED** |
| PR #187 manifest and migration IDs at exact head | **STATICALLY VERIFIED** |
| Booking/lifecycle donor 025/026 provenance | **STATICALLY VERIFIED** |
| Donor 061 versus 071 overlap | **STATICALLY VERIFIED; 061 not selected** |
| Collision-free candidate map | **PROPOSED; owner review required** |
| Full SQL dependency and data preflight | **PARTIAL; not executable-ready** |
| Fresh-install / upgrade / rerun tests | **NOT RUN** |
| Applied DB history, checksums, backups and PostgreSQL version | **UNKNOWN** |
| Authorization to edit or execute SQL / merge PRs | **NOT GRANTED** |

**AP-01 remains PREPARATION IN PROGRESS.** This update is documentation-only. No SQL, application source, runtime route, migration manifest or existing PR was changed. No test or database command was run. PR #187 and PR #197 remain untouched.


### 17.7 Migration-runner and PostgreSQL acceptance harness parity gate

Static source inspection at the same main baseline found that the runner and its two acceptance layers are not all synchronized:

| Component | Main blob SHA | Current contract |
|---|---|---|
| `src/migration-runner.mjs` | `5047cf5c413094a6c487e6f6573d59c265fee8e5` | `validateManifest()` hardcodes the exact ordered filename list 001–025; each ledger `version` is the 1-based manifest position, while `filename` is stored and checksum-verified separately |
| `tests/migration-runner.test.mjs` | `a78fab78cc223c568b2441669886c9fe62ebfc3b` | Unit fixture and fresh-install assertions already use 25 migrations |
| `scripts/run-migration-runner-postgres16-acceptance.mjs` | `7008e139ec9501ae31223f42e5f2155f83085a25` | Rollback recovery and final-ledger assertions still expect the old 001–023 sequence |
| `docs/audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md` | `17090ed662622309d29f51ad53672b64acf6688d` | Several descriptions and examples still state 001–023 |

**Concrete acceptance-harness mismatch:** the PostgreSQL script injects a deliberate failure into migration 023 after 001–022, which remains a valid rollback checkpoint. But after restoring the original SQL it expects only migration 023 to apply and expects a final 23-row ledger. The current manifest contains 025, so recovery will apply 023, 024 and 025; the expected applied count is three, and the final ledger count is 25. The script also inserts its synthetic unknown-history row at version 24, which now collides with the real migration 024 ledger row after a complete run. Its unknown-version probe must use a free version after the current manifest (or another explicitly impossible history shape), then remove that row in cleanup.

**Required parity work before PostgreSQL acceptance:**
1. Update the acceptance harness recovery expectation to the exact pending suffix 023–025, with 22 previously applied entries and 25 final entries.
2. Move the synthetic unknown-history probe away from occupied version 24 and assert the expected refusal without leaving test residue.
3. Update the runner audit/status documentation from 001–023 to the actual 001–025 manifest, including the current expected PostgreSQL schema checks.
4. When AP-01 adds migrations, update `validateManifest()`, its unit fixture and counts, the PostgreSQL harness rollback/recovery/ledger assertions, and the migration-runner documentation in the same bounded change.
5. Decide the meaning of numeric prefixes versus ledger versions. The runner assigns ledger version by manifest position and verifies the exact filename; it does not currently parse the filename prefix into the ledger version. If the canonical manifest preserves gaps such as 031 or 034, document and test that ordinal-ledger rule. Alternatively, choose a contiguous canonical filename sequence before freezing the manifest. Do not silently assume filename prefix and ledger version are interchangeable.

The runner itself verifies PostgreSQL 16+, separate migration/runtime roles, explicit non-production environment/database confirmation, advisory serialization, checksum identity, unknown/out-of-order history refusal, and transactional DDL plus ledger insertion. Those are useful implemented source safeguards, but the test harness mismatch above means the full PostgreSQL acceptance script is not currently reliable against the 001–025 manifest.

**Status:** static source mismatch confirmed; no code or harness was modified and no unit/PostgreSQL test was executed.


### 17.8 Append-only manifest compatibility check against PR #187 (2026-12-14)

A focused static check was performed against the exact PR #187 manifest and SQL files, using the append-only filename contract prepared in PR #200. This is a compatibility review only; no migration SQL or manifest was changed.

**Exact PR #187 manifest:** blob `b90bb7a76868123586f122c01fc96b0a55e9627b`. It preserves main 001–025 and appends source filenames 028, 030, 032, 033 and 035. The proposed append-only runner rule accepts strictly increasing prefixes with gaps; the ledger version remains the 1-based manifest position, not the numeric filename prefix.

**Collision result:** the candidate map in §17.3 is internally ordered and compatible with that rule, but there are two mutually exclusive calendar/attachment layouts. Do not combine them:

| Layout | Appended filenames after 025 | Decision / constraint |
|---|---|---|
| Attachments included | 026 booking references; 027 deal lifecycle; 028 attachment metadata; 029 calendar events; 030 showing integrity; 032 event/property links; 033 command idempotency; 035 property feedback | Collision-free candidate. PR #187 source migration `028_crm_calendar_events.sql` must be canonically renamed/re-written as `029_crm_calendar_events.sql`, and its manifest entry and any filename references must change together. |
| Attachments excluded | 026 booking references; 027 deal lifecycle; 028 calendar events; 030 showing integrity; 032 event/property links; 033 command idempotency; 035 property feedback | Calendar keeps PR #187's 028 ID. Do not add attachment metadata at 028. |

In both layouts:
- 031 remains deferred (no-show recontact task migration is not in PR #187's manifest).
- 034 remains unused; Buyer Matching V2 metadata is already active as main 025 and must not be duplicated.
- 030, 032, 033 and 035 retain their proposed IDs. Gaps are valid under the ordinal-ledger contract, but filenames must remain strictly increasing.
- No outbox migration is required by the inspected PR #187 calendar and feedback repositories: neither repository calls the workflow-trigger outbox. Do not add 029/036 outbox migrations to this slice absent a concrete consumer and approved scope.

**SQL dependency spot-check at PR #187 head:**

| Source migration | Blob SHA | Static dependency confirmed |
|---|---|---|
| `028_crm_calendar_events.sql` | `c22eb05abc69d1b18f11c434be3dd8bab26d8d0a` | Creates calendar events/attendees; composite `(lead_id, contact_id)` FK to main `key_leads` contract from 009; actor FKs to main users. |
| `030_crm_showing_integrity.sql` | `68f1661e961741e0d24c5f29e6f87ae51a5e5425` | Alters calendar events and adds interaction/event relationship constraints; depends on 028 and main CRM interaction schema. |
| `032_calendar_event_properties.sql` | `6aa4b2564a6744d26ecf2c46eeec0d6e6f4df4b3` | Links calendar events to catalogue properties; depends on 028 and main 023 property catalogue. |
| `033_calendar_event_command_idempotency.sql` | `d71591bb89096fb669eb82ad1ab68a5281d649b8` | Command replay ledger references users and calendar events; depends on 028. UPDATE/DELETE and TRUNCATE protections are present in this source file. |
| `035_calendar_event_property_feedback.sql` | `9b734fd516a047b3b95f3ed817cde926b1cd9d22` | Feedback references event/property links and held-showing fields; depends on 028, 030 and 032. UPDATE/DELETE and TRUNCATE protections are present in this source file. |

**Concrete rewrite blocker found:** PR #187 migration 035 currently contains its own `BEGIN;` and `COMMIT;` wrappers. The canonical runner owns one transaction per migration, including ledger/checksum insertion. Therefore 035 cannot be copied unchanged into the canonical migration set: remove the wrappers in the canonical rewrite and verify the complete migration plus ledger write remains atomic under the runner. This is a source-level finding, not a test result.

**Other acceptance gates remain:** verify 030's historical-row defaults and all FK/unique constraints on a disposable PostgreSQL 16 database; test append-only UPDATE/DELETE/TRUNCATE denials for 033 and 035; verify event/property feedback trigger behavior and actor/time-window conditions; perform catalogue availability-field reconciliation for any repository query that projects property status; and validate the exact composite FK target from main 009. The SQL spot-check does not establish upgrade safety against an existing database.

**Disposition:**
- Filename ordering and append-only compatibility: **STATICALLY COMPATIBLE**, provided one of the two layouts above is selected.
- Attachment inclusion: **OWNER SCOPE DECISION REQUIRED** before choosing 028/029.
- PR #187 035 transaction wrapper: **CANONICAL REWRITE REQUIRED**.
- SQL execution, unit tests, PostgreSQL 16 acceptance, applied-history preflight and merge authorization: **PENDING / NOT PERFORMED**.

No SQL, application source or manifest was modified in this check. No tests or database commands were run.


## 18. Canonical AP-01 sequence — supersedes earlier proposed slots (2026-12-14)

The current owner-approved attachment-first planning sequence is:

| Version | Candidate | Current disposition |
|---:|---|---|
| 028 | CRM attachments metadata/lifecycle | Deferred, PR #202; not registered |
| 029 | CRM calendar events/attendees | Deferred, PR #201; not registered |
| 030 | Showing integrity | Deferred |
| 031 | No-show recontact task extension | Deferred; owner/product scope still required |
| 032 | Calendar-event/property links | Deferred |
| 033 | Calendar command idempotency | Deferred |
| 034 | Intentionally unused | No migration; Buyer Matching V2 metadata is already active as main migration 025 |
| 035 | Per-property showing feedback | Deferred |

Rules:
- Keep the active manifest immutable at 001–025 until the attachment 028 and calendar 029 candidates are jointly reviewed and accepted.
- Keep every AP-01 SQL file under `sql/deferred/ap01/`; no AP-01 candidate is registered in the active manifest.
- 028 must precede 029. Do not introduce no-op gaps, renumber existing active migrations, or use ordinal list positions as migration IDs. The runner derives IDs from migration filenames.
- PR #204 is the current reconciliation candidate for the attachment/calendar stack and carries the filename-derived PostgreSQL acceptance-harness correction previously split across PRs #199 and #203. Those PRs are superseded; do not merge them independently.
- PR #198's earlier migration sequence proposal is superseded by this section and the current PR #204 candidate.
- No migration has been executed and no database was accessed. Unit, PostgreSQL 16, runtime and browser acceptance remain NOT RUN.
- This section records planning state only. It does not authorize activation, migration execution, deployment or production use.

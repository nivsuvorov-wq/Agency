> **Current-main status notice — 2026-12-24:** This is a historical migration-dependency snapshot from feature/key-os-phase2-won-milestone-ui. It is superseded for current execution decisions by the main migrations.manifest.json, migration-runner.mjs, current implementation catalog and Release Control §3C. At the time of this 2026-12-24 notice, current main contained 100 SQL files and the active manifest ended at 025; this notice is superseded by the 2026-12-28 addendum below, when the manifest was extended through 029. The main runner enforces the reviewed active sequence. The old 69-asset count, branch-local migration 062 references and “no canonical manifest” conclusions are not current-main facts. No migration has been executed by this inventory.\n\n> **CURRENT-STATE NOTICE (2026-12-24):** This is a historical dependency map derived from feature/key-os-phase2-won-milestone-ui on 2026-12-11. Its 69-SQL-asset count, duplicate-prefix analysis and statement that no Event Core migration runner exists describe that old branch snapshot, not current main. At the time of this 2026-12-24 notice, current main had active manifest 001–025; the current main addendum below records the later 001–029 sequence. The manifest-backed runner remains authoritative. This document is a source-derived dependency reference, not an executable sequence.

# KEY OS — PostgreSQL migration dependency map
**Audit date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch audited:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static source inspection of `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/`. No SQL was executed.

## 1. Executive result

The directory contains **69 SQL assets**:
- **65 numbered schema/change scripts** (001–061, with four duplicated numeric prefixes);
- **4 read-only preflight/inventory scripts** (004, 007, 009 and the lead-lifecycle inventory).

There are **four duplicated numbered prefixes**: 020, 021, 022 and 023. Prefix is therefore not a unique migration identity. There is no verified canonical ordered manifest and no production Event Core migration command in the inspected package. Do not sort by filename and apply.

The map below is a **static dependency proposal**, derived from SQL object creation, ALTER targets, foreign keys, explicit comments and known table prerequisites. It is not a deployment-approved sequence. Dependencies that are inferred from repository/table use are labelled as such; actual database state and historical rollout are unknown.

## 2. Migration asset classification

| File | Primary change | Required prior objects / dependency | Classification and caution |
|---|---|---|---|
| 001_init.sql | Contacts, leads, lead events | Fresh Event Core schema | Bootstrap; foundational |
| 002_phone_key_normalization.sql | Generated phone identity key + unique index | 001 / `key_contacts` | Destructive rebuild of phone_key; collision preflight recommended |
| 003_crm_interactions_tasks.sql | Users, interactions, tasks | 001 contacts/leads | Foundational CRM + users |
| 004_responsible_user_fk.sql | Lead responsible-user UUID FK | 001, 003 (`key_users`) | Data-dependent; run 004 preflight and manually reconcile legacy IDs |
| 005_crm_audit_events.sql | Append-only audit event store | 003 (`key_users`) | Foundational audit |
| 006_audit_append_only.sql | Audit mutation/truncate guards | 005 | Security/integrity hardening |
| 007_phone_key_ru_normalization.sql | Replace phone normalization rule | 001, 002 (`key_contacts`) | Rebuilds generated column/index; run 007 preflight; never merge records automatically |
| 008_scope_list_order_indexes.sql | Lead/task cursor indexes | 001, 003 | Performance-only |
| 009_relational_integrity_constraints.sql | Composite lead/contact/interaction/task FKs | 001, 003 | Data-dependent; run 009 preflight; rejects existing mismatches |
| 010_task_assignment_version.sql | Task assignment version column/check | 003 (`key_tasks`) | Additive |
| 011_crm_deals.sql | Deal aggregate and audit triggers | 001, 003, 005 | Deals reference leads/users and audit log |
| 012_finance_core.sql | Commission bases, expenses, movements | 011, 003, 005 | Finance core; references deals/users/audit |
| 013_employee_sessions.sql | Employee sessions | 003 (`key_users`) | Auth foundation |
| 014_employee_credentials.sql | Credentials, activation tokens, audit triggers | 003, 005 | Auth foundation; audit dependency |
| 015_argon2_phc_parameter_order.sql | Credential hash constraint correction | 014 | Constraint replacement; requires credentials table |
| 016_login_rate_limit_buckets.sql | Login rate-limit buckets | None beyond PostgreSQL base | Auth support; standalone schema asset |
| 017_lead_assignment.sql | Assignment history, task handoff, idempotency receipts | 001, 003 | Explicitly described as idempotent; schema + trigger/function replacement |
| 018_employee_mfa_state.sql | MFA state + audit triggers | 003, 005 | Auth foundation |
| 019_employee_auth_challenges.sql | Auth challenge records + audit triggers | 003, 005 | Auth foundation |
| 020_background_job_queue.sql | Durable background jobs and attempts | PostgreSQL base | Queue foundation; duplicate prefix |
| 020_object_field_metadata.sql | Object/field metadata registry | PostgreSQL base | Metadata foundation; duplicate prefix |
| 021_custom_field_values.sql | Typed custom field values | 020 object/field metadata | FK dependency; duplicate prefix |
| 021_job_scheduler.sql | Schedules and occurrences | 020 background job queue | FK dependency; duplicate prefix |
| 022_crm_saved_views.sql | Personal/team saved-view storage | 003 (`key_users`) | CRM configuration; duplicate prefix |
| 022_object_relation_metadata.sql | Relation metadata | 020 object/field metadata | FK dependency; duplicate prefix |
| 023_real_estate_catalog.sql | Developers, projects, properties, history | 003 users; 020 object metadata for seed metadata | Catalogue foundation; duplicate prefix |
| 023_record_relations.sql | Generic record relation rows | 022 relation metadata; 003 users | FK dependency; duplicate prefix |
| 024_buyer_matching.sql | Buyer requirements and shortlist | 001, 003, 023 properties | Domain dependency |
| 025_canonical_booking_inventory.sql | Canonical project/property FKs on deals | 011 deals, 023 projects/properties, 005 audit | Booking/inventory dependency; constraint creation is not uniformly guarded for rerun |
| 026_deal_lifecycle.sql | Append-only deal lifecycle events | 011 deals, 003 users | Lifecycle foundation |
| 027_marketing_spend_ledger.sql | Marketing spend ledger | 003 users | Finance/marketing |
| 028_agent_commission_allocations.sql | Commission allocations | 011 deals, 003 users | Finance extension |
| 029_agent_kpi_plans.sql | Agent KPI plans and targets | 003 users | KPI |
| 030_notification_receipts.sql | Notification receipts | 003 users | Notifications |
| 031_crm_workflow_policies.sql | Workflow policy records | 003 users | Workflow foundation |
| 032_crm_workflow_engine.sql | Workflow definitions/runs/notifications | 003 users, 005 audit | Initial workflow persistence; explicit manual execution model |
| 033_crm_workflow_conditions.sql | Workflow conditions JSON + constraint | 032 workflows | Additive alteration |
| 034_crm_attachments.sql | Private attachment metadata/audit | PostgreSQL base; self-referential attachment FK | Attachment foundation |
| 035_crm_calendar_events.sql | Calendar events and attendees | 001, 003 contacts/leads/users | Calendar foundation |
| 036_calendar_reminder_notifications.sql | Reminder receipts | 035 events, 003 users | Calendar extension |
| 037_object_page_layouts.sql | Object page layouts | 020 object metadata, 003 users | UI metadata |
| 038_object_page_widget_configs.sql | Widget configuration | 020 object metadata, 003 users | UI metadata |
| 039_widget_instance_ids.sql | Widget instance identity/backfill | 038 widget configs | Data backfill + constraint replacement |
| 040_workflow_trigger_outbox.sql | Transactional workflow trigger outbox | 005 audit, 020 background queue | Header explicitly requires both; queue/outbox integration |
| 041_crm_workflow_versions.sql | Immutable workflow snapshots | 032 workflows, 006 audit append-only | Header explicitly states both prerequisites |
| 042_crm_workflow_activation.sql | Activation state/events and version graph index | 032, 041 (workflow versions) | Workflow activation layer |
| 043_crm_workflow_executions.sql | Durable execution identity and queue handoff | 020 queue, 032, 041, 042, 005 audit, 003 users | Header explicitly lists 020/032/041/042; FK references audit/users/version |
| 044_crm_saved_view_defaults.sql | User/team default saved views | 022 saved views, 003 users | Saved-view extension |
| 045_crm_workflow_execution_steps.sql | Durable workflow execution steps | 043 executions | FK dependency |
| 046_crm_workflow_execution_completion_guard.sql | Completion guard trigger | 043 executions; step state semantics from 045 | Workflow integrity; inspect trigger assumptions before rollout |
| 047_crm_workflow_action_effects.sql | Durable action-effect intent/outcome ledger | 045 execution steps; 003 users | Effect persistence only; not a provider executor |
| 048_crm_workflow_action_effect_registry_pin.sql | Pin provider registry revision/fingerprint on effects | 047 action effects | Additive |
| 049_crm_workflow_execution_provider_registry_snapshot.sql | Provider registry snapshot on execution | 043 executions | Additive |
| 050_crm_workflow_action_effect_reconciliation_provenance.sql | Effect reconciliation provenance | 047 action effects | Additive |
| 051_crm_workflow_reconciliation_evidence_receipts.sql | Signed reconciliation evidence receipts | 047 effects; 050 provenance fields | Evidence dependency; append-only receipt ledger |
| 052_crm_workflow_execution_wake_receipts.sql | Durable wake receipts for successor jobs | 043 executions, 020 queue | Header says persistence only; resume wiring is separate |
| 053_crm_workflow_step_claim_fencing.sql | Bind running step to queue delivery attempt | 045 execution steps, 020 queue | Claim-fencing integrity |
| 054_crm_showing_integrity.sql | Showing fields and event-linked interaction constraints | 035 calendar, 003 interactions/users | Showing extension |
| 055_crm_showing_recontact_tasks.sql | Event-scoped recontact tasks | 054 showing/calendar fields, 003 tasks | Task/calendar extension |
| 056_deal_signed_contract_evidence.sql | Optional evidence columns initially constrained as required | 026 lifecycle, 034 attachments | Historical/new-write policy; later superseded by 060 |
| 057_calendar_event_properties.sql | Calendar-event/property junction | 035 events, 023 properties, 003 users | Multi-property showing extension |
| 058_crm_attachment_scanning_state.sql | Attachment scan-state constraint/index | 034 attachments | **No explicit BEGIN/COMMIT**; drop/add constraint must be atomic in runner |
| 059_crm_attachment_manager_review.sql | Manager review columns/constraints/audit action | 034 attachments/audit | **No explicit BEGIN/COMMIT**; several dependent DDL steps must be atomic |
| 060_deal_signed_contract_optional_evidence.sql | Make attachment evidence optional; signed_at remains required | 056 lifecycle evidence constraint | Deliberate policy correction; replaces 056 check |
| 061_deal_developer_document_handoff.sql | Developer document handoff lifecycle statuses | 026 lifecycle | Lifecycle constraint replacement; explicit transaction |

## 3. Read-only preflight assets (not migrations)

| File | Intended target | Behaviour |
|---|---|---|
| 004_responsible_user_preflight.sql | 004_responsible_user_fk.sql | Read-only counts and identifiers for legacy responsible IDs that do not map to users; output is restricted and must be manually reconciled |
| 007_phone_key_ru_normalization_preflight.sql | 007_phone_key_ru_normalization.sql | Read-only report of normalized phone-key collisions; no merge/delete |
| 009_relational_integrity_preflight.sql | 009_relational_integrity_constraints.sql | Read-only identifiers for lead/contact/interaction/task mismatches |
| preflight_lead_lifecycle_inventory.sql | Lead lifecycle rollout/inventory | Read-only lifecycle inventory; classify separately from numbered migration sequence |

Preflight scripts must never be auto-applied as migrations. They are operational gates with human review.

## 4. Dependency clusters and partial order

The following edges are directly stated by file comments or enforced by referenced objects:

- **Bootstrap/CRM:** 001 → 003 → (004, 005, 008, 009, 010, 011, 013, 014, 017, 018, 019, 022 saved views, 027, 029, 030, 031, 035).
- **Phone normalization:** 001 → 002 → 007. Run 007 preflight immediately before 007 against the target data snapshot.
- **Audit:** 003 → 005 → 006. Audit-writing triggers in 011/012/014/018/019/032 require the audit table; immutable workflow snapshots in 041 explicitly require 006.
- **Finance/deals:** 001/003/005 → 011 → 012; 011 → 025 and 026; 011 → 028. 027 and 029 are separate user-backed ledgers.
- **Metadata:** 020 object metadata → 021 custom field values; 020 object metadata/fields → 022 relation metadata → 023 record relations; 020 object metadata → 023 catalogue metadata seed → 037/038; 038 → 039.
- **Queue/scheduler:** 020 background queue → 021 scheduler; 020 queue + 005 audit → 040 workflow outbox.
- **Catalogue/booking/matching:** 023 catalogue → 024 buyer matching; 011 deals + 023 inventory → 025 canonical booking inventory; 023 properties + 035 calendar → 057 calendar-event properties.
- **Calendar/showings:** 035 calendar + 003 interactions → 054; 054 → 055; 035 + 003 → 036.
- **Workflow:** 031 policy storage and 032 workflow engine are separate foundations; 032 → 033; 032 + 006 → 041 → 042 → 043; 020 queue and 005 audit also feed 043; 043 → 045 → 046/047 → 048/050 → 051; 043 → 049/052; 020 queue + 045 → 053.
- **Deal evidence/handoff:** 026 lifecycle + 034 attachments → 056 → 060; 026 → 061.
- **Attachment review/scanning:** 034 → 058/059.

This is a partial order, not a fully validated topological sort. Some edges are inferred from the source code's schema contracts and feature semantics; verify them against every SQL body and target database before release.

## 5. Rerun, transaction and data-safety findings

### 5.1 Destructive or data-dependent changes

- 002 and 007 drop/recreate the generated `key_contacts.phone_key` column and unique index. They do not merge contacts. Unique-index creation fails on collisions. 007 has an explicit collision preflight.
- 004 adds a UUID FK to legacy responsible-user data. The preflight identifies unmapped values; no automatic identity mapping is safe.
- 009 deliberately rejects existing relational mismatches before adding composite constraints.
- 039 backfills `instance_id=widget_key`, then changes uniqueness/check constraints.
- 056 adds a `NOT VALID` signed-contract evidence check requiring evidence attachment; 060 deliberately replaces it so attachment evidence is optional while `signed_at` remains mandatory. The intended canonical final state includes both 056 and 060 in order.
- 061 replaces lifecycle status constraints to add developer handoff milestones.
- 058 and 059 alter attachment state/review constraints. They must be executed atomically to avoid a partially altered schema.

### 5.2 Explicit transaction boundaries

Most reviewed migration files use explicit `BEGIN` / `COMMIT`. Two exceptions were confirmed:
- 058_crm_attachment_scanning_state.sql
- 059_crm_attachment_manager_review.sql

For these, separate psql/autocommit execution can commit the DROP before the replacement constraint is installed. Any future runner should wrap each migration file in a transaction when supported, or these files should be corrected in a reviewed change before production application. Do not silently edit existing migration history.

### 5.3 Idempotency is not uniform

- Some scripts use `IF NOT EXISTS` / `CREATE OR REPLACE` and/or explicit trigger replacement (for example 017, 032, 039, 041, 054); this does not automatically make every operation in the file safe to rerun.
- Several foundational migrations create tables/constraints without `IF NOT EXISTS` (for example 001, 003, 005, 011, 012, 013, 014). Treat them as one-time migrations.
- 025 adds named unique/FK constraints without a guarded existence check; do not assume safe rerun.
- 009 uses explicit precondition checks for data mismatches but adds named constraints without a rerun guard.
- A future manifest must record a migration as applied exactly once and use a checksum; it must not rely on blind rerun semantics.

## 6. Required migration release design (not implemented)

Before production migration tooling is designed or applied:

1. Verify the complete dependency graph against SQL bodies, repository query usage and historical deployment records.
2. Assign unique stable migration IDs independent of legacy numeric prefixes; preserve original filenames for traceability.
3. Classify each asset as bootstrap migration, forward migration, preflight/manual operation, or superseded-but-required historical step.
4. Define per-file checksum, dependency list, transactional mode, lock strategy, timeout/lock timeout, failure recovery and operator approval.
5. Establish whether all schema changes are applied in one controlled release or staged with application compatibility windows.
6. Build a disposable PostgreSQL acceptance scenario that applies the entire manifest from empty schema, then a documented legacy upgrade path; compare final schema and invariants.
7. Only after owner approval, implement runner and run PostgreSQL acceptance. No current migration command or release runner is implied by this document.

**Do not rename/resequence existing SQL files now. Do not apply any migration.** The current audit is static and does not establish which migrations have already been applied in any environment.

## 7. Audit evidence and limitations

- Evidence: SQL file contents, explicit comments, CREATE/ALTER/REFERENCES statements and targeted preflight bodies in the audited branch.
- File inventory: 69 SQL assets (65 numbered schema/change scripts + 4 preflight/inventory scripts).
- No PostgreSQL connection, schema introspection, migration execution, browser test, GitHub Actions run or deployment acceptance was performed.
- Production database migration history and current schema version are unknown.
- The dependency map is a source-derived proposal; unresolved/inferred edges must be validated before becoming a release manifest.


## 8. PostgreSQL acceptance harness coverage cross-check

Static inspection of `tests/postgres-acceptance.mjs` and the PostgreSQL assertion modules it imports found direct SQL-file references for **47 of the 65 numbered schema/change scripts**. The harness is not a single all-migrations-from-empty-schema test; it creates named isolated schemas for different scenarios and applies selected files in each scenario.

### 8.1 Numbered scripts explicitly referenced by PostgreSQL acceptance

- Bootstrap/CRM/auth: 001–019 (with 002 and 007 exercised in dedicated legacy/collision paths; 004 and 009 have preflight scenarios).
- Queue/metadata: 020 background queue, 020 object metadata, 021 custom field values, 021 scheduler, 022 relation metadata, 023 record relations.
- Workflow: 032 engine, 040 trigger outbox, 041 versions, 042 activation, 043 executions, 045–051 execution steps/effects/reconciliation evidence.
- Attachments/contracts: 034 attachments, 056 signed-contract evidence, 058 scan state, 059 manager review, 060 optional evidence.
- Calendar: 035 calendar events and 036 reminder notifications.
- Record pages: 037 layouts, 038 widget configs, 039 widget instance IDs.

### 8.2 Numbered scripts not explicitly referenced by this PostgreSQL acceptance harness

18 files are not directly referenced in the inspected harness or its imported PostgreSQL assertion modules:
- 022_crm_saved_views.sql
- 023_real_estate_catalog.sql
- 024_buyer_matching.sql
- 025_canonical_booking_inventory.sql
- 026_deal_lifecycle.sql
- 027_marketing_spend_ledger.sql
- 028_agent_commission_allocations.sql
- 029_agent_kpi_plans.sql
- 030_notification_receipts.sql
- 031_crm_workflow_policies.sql
- 033_crm_workflow_conditions.sql
- 044_crm_saved_view_defaults.sql
- 052_crm_workflow_execution_wake_receipts.sql
- 053_crm_workflow_step_claim_fencing.sql
- 054_crm_showing_integrity.sql
- 055_crm_showing_recontact_tasks.sql
- 057_calendar_event_properties.sql
- 061_deal_developer_document_handoff.sql

This statement is scoped narrowly: it means **not explicitly referenced by this PostgreSQL acceptance harness**, not that no unit/static test exists anywhere. Separate unit tests, repository tests and static schema assertions may cover related application contracts, but they do not prove these SQL migrations apply correctly to PostgreSQL.

### 8.3 Re-run evidence inside the harness source

The main fresh-schema scenario deliberately applies 010 and 011–019 twice in sequence (the repeated set is 010, 011, 012, 013, 014, 015, 016, 017, 018 and 019). This is source-level evidence that those scripts are intended to tolerate the tested repeat path. It does not establish uniform idempotency for the remaining migration set.

Other targeted paths exercise:
- 002 on a legacy table with duplicate normalized keys and verify rollback/preservation;
- 007 on fresh/legacy phone data and collision rollback;
- 004 with UUID and non-UUID legacy responsible IDs;
- 009 with relational mismatch preflight and fail-closed behaviour;
- 040 outbox, 041/042 workflow version/activation and 043/045–051 execution/effect/evidence slices;
- 058/059 attachment scanning and manager review; 056/060 signed-contract evidence policy.

### 8.4 What this changes

The PostgreSQL acceptance suite is more substantial than a few isolated smoke checks: it covers 47 migration assets and many transactional invariants. However, **18 numbered migrations remain outside this harness's explicit SQL application path**, and the harness still does not apply all 65 numbered scripts in one canonical order. The next acceptance milestone should add missing migration coverage and a fresh-install/upgrade manifest scenario, after the dependency graph and release design are approved.

No test was run during this audit. Coverage above is derived from static references in test source only.


## 9. Cross-layer test coverage for the 18 migrations outside the PostgreSQL harness

The earlier section 8 list is specifically about **SQL application in the PostgreSQL acceptance harness**. A second static pass inspected relevant unit, repository-contract, HTTP and schema tests. The result is not binary: several features have meaningful application-level tests while their migration is not applied in PostgreSQL acceptance.

| Migration | Application/schema tests found | Remaining evidence gap |
|---|---|---|
| 022 CRM saved views | `crm-http.test.mjs` covers saved-view-driven record workspace columns and recursive filters (lines 761, 802); repository source has validation/CRUD logic | No dedicated saved-view repository persistence test or PostgreSQL migration application found |
| 023 Real-estate catalogue | `crm-catalog-navigation.test.mjs` covers browser navigation/deep links | No focused catalogue repository/schema persistence test found |
| 024 Buyer matching | Repository and HTTP routes exist in source | No dedicated buyer-matching repository, HTTP route, or PostgreSQL test found in the inspected server test set; high-priority gap |
| 025 Canonical booking inventory | `deal-repository.test.mjs` validates deal creation/booking input; `crm-http.test.mjs` tests lifecycle API | No PostgreSQL test applies 025 and verifies project/property FK and unique booking invariants |
| 026 Deal lifecycle | `deal-lifecycle-repository.test.mjs`, `crm-http.test.mjs` lifecycle route tests | No PostgreSQL application of 026 in the acceptance harness |
| 027 Marketing spend ledger | Marketing analytics repository tests exist | Analytics aggregation tests are not tests of spend-ledger insert/update/read persistence; no focused spend-ledger test found |
| 028 Agent commission allocations | Finance repository tests cover commission basis, expenses, movements and reconciliation | No focused commission-allocation repository or PostgreSQL test found |
| 029 Agent KPI plans | Sales analytics tests cover reporting metrics | No focused KPI plan/target CRUD, versioning or PostgreSQL test found |
| 030 Notification receipts | Workflow dispatch tests mention notification trigger descriptors | No focused notification-receipt repository or PostgreSQL persistence test found |
| 031 Workflow policies | Workflow engine repository tests cover workflow definitions and audit transaction behaviour | These are not tests of `key_crm_workflow_policies`; no policy repository/HTTP/PG test found |
| 033 Workflow conditions | `crm-workflow-graph-validator.test.mjs` tests condition-node cardinality and graph validation | This tests graph-level condition structure, not persistence constraint added by 033 or full evaluator semantics |
| 044 Saved-view defaults | Generic saved-view HTTP/workspace tests exist | No focused user/team default persistence and precedence test or PostgreSQL application found |
| 052 Workflow wake receipts | Workflow execution contract/repository-contract tests cover waiting/resume states and queue lease identity | No dedicated wake-receipt contract/repository/PG test found for generation, fingerprint, uniqueness and consume/cancel semantics |
| 053 Workflow step claim fencing | `crm-workflow-execution-repository-contract.test.mjs` tests stale/reassigned/expired queue leases and fencing snapshots | No PostgreSQL application of 053 validating DB check/foreign-key/index constraints |
| 054 Showing integrity | `crm-calendar-event-properties.test.mjs` covers multi-property showing links; HTTP tests cover adjacent calendar behaviour | No PostgreSQL application of showing purpose/responsible-agent/outcome/event-reaction constraints found |
| 055 Showing recontact tasks | HTTP/source paths include recontact task operation | No focused test for one-follow-up-per-event uniqueness, event/lead integrity or atomic task creation found |
| 057 Calendar event properties | Dedicated `crm-calendar-event-properties.test.mjs` tests junction semantics, repository transactional behaviour and HTTP contract | No PostgreSQL application of 057 in the acceptance harness |
| 061 Developer document handoff | `deal-lifecycle-repository.test.mjs` covers handoff-before-contract rule; `schema.test.mjs` statically checks lifecycle extension | No PostgreSQL application of 061 in the acceptance harness |

### 9.1 Highest-value missing tests

1. **Buyer matching (024):** repository tests for agent/manager scope, lead/property ownership, shortlist idempotency, invalid property state and transactional consistency; HTTP tests for suggest/get/save/add/update; PostgreSQL tests for requirements and shortlist FKs/uniqueness.
2. **Catalogue (023) + booking (025):** PostgreSQL tests for canonical developer→project→property relationships, inventory status transitions, unique unit identity, booking concurrency and deal/property consistency.
3. **Finance extensions (027–029):** marketing spend ledger persistence; commission allocation totals/idempotency/reversal; KPI period/target constraints and optimistic version updates.
4. **Notifications (030) + saved-view defaults (044):** receipt deduplication/read-state and personal/team default precedence, visibility and referential integrity.
5. **Workflow (031/033/052/053):** policy persistence and trigger evaluation; condition JSON/evaluator parity; wake receipt generation/fingerprint/consumption; database-level claim fencing under concurrent worker reclaim.
6. **Showings (054/055/057):** showing invariants, one reaction per event, event-linked recontact task uniqueness and multi-property links under transaction rollback.

### 9.2 Test-status vocabulary

- **PG_APPLIED_IN_ACCEPTANCE:** SQL file explicitly applied by PostgreSQL acceptance source.
- **SCHEMA_STATIC_ASSERTION:** test reads SQL text and asserts fragments/contracts; does not execute the migration.
- **UNIT_OR_REPOSITORY_CONTRACT:** application logic is tested with mocks/fakes/contracts; not DB schema acceptance.
- **HTTP_CONTRACT:** route, validation, authorization and response delegation tested; not persistence acceptance.
- **NO_FOCUSED_TEST_FOUND:** no focused test found in inspected server test inventory. This is not a claim that no external/manual test exists.

No tests were executed in this audit. Findings are based on static source inspection only.


## 10. Calendar acceptance follow-up — migration prerequisites and test classification correction

The dedicated calendar audit is recorded in `docs/architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md`.

The earlier table entry for migration 057 overstated the evidence: `crm-calendar-event-properties.test.mjs` reads SQL/repository/HTTP/UI source as text and asserts regex fragments. It is a **SCHEMA_STATIC_ASSERTION**, not a transactional repository or HTTP test. The same applies to the showing-related portions of that test. The timeline projection test is also source-text/static.

A further acceptance wiring defect is confirmed:
- `assertMeetingReminderEngine` applies 020, 035 and 036 (each twice), then calls the current `createCrmCalendarEventRepository`.
- Current repository INSERT requires columns from 054 (`event_purpose`, `responsible_agent_id`).
- The repository always reads `key_calendar_event_properties` after create/update, introduced by 057.
- Migration 057 references `key_properties`, created by 023.
- The fresh acceptance migration sequence does not apply 023, 054 or 057 before invoking the reminder assertion.
- Migration 055 is also not applied; it is required to exercise the recontact-task FK/uniqueness constraints.

Thus calendar reminder PostgreSQL acceptance is **INVALID_AS_CURRENTLY_WIRED** until the helper's isolated schema includes the prerequisites in dependency order. The 055 recontact path has no focused repository/HTTP/PG test found. No PostgreSQL execution was attempted.


## 7. Buyer Matching v2 metadata migration added after the audited range

| File | Primary change | Required prior objects / dependency | Classification and caution |
|---|---|---|---|
| 062_buyer_matching_v2_requirement_metadata.sql | Adds `property_type_explicit` and JSONB `criterion_importance` to `key_buyer_requirements` | 024 buyer requirements table | Additive; legacy property_type defaults are deliberately backfilled as non-explicit. Does not alter inventory or shortlist rows. |

Migration 062 was chosen because this repository already contains multiple duplicated prefixes 020–023 and a distinct 025 canonical booking inventory script. Do not assign another file to a duplicated prefix.

**Execution status:** migration 062 is source-present only. The Event Core package does not expose a verified general-purpose production migration runner, and the PostgreSQL acceptance harness does not currently apply migration 024/062 in its fresh-schema path. Do not infer that the migration has been applied. A dedicated migration assertion and explicit test-harness wiring are still required before PostgreSQL acceptance.

### 7.1 Harness wiring update

The Event Core PostgreSQL acceptance harness now contains a dedicated buyer-matching v2 migration assertion path. It creates an isolated schema, applies the required prerequisite SQL assets (001, 003, 005, 020 metadata, 023 catalogue, 024 buyer matching), creates a legacy requirement row, applies 062, and asserts legacy explicitness defaults, criterion-importance JSON object semantics and invalid-shape rejection.

This is **test source wiring only**. The PostgreSQL acceptance command has not been run, and migration 062 has not been applied to any persistent environment. The general migration-sequencing/production-runner gap remains unchanged.

### 7.2 Migration 062 constraint refinement

Migration 062 now constrains `criterion_importance` to a JSON object whose values are only `required`, `preferred` or `informational`, in addition to the object-shape check. The PostgreSQL assertion helper now covers both invalid JSON shape and invalid enum value rejection. This helper remains wired but NOT_RUN.

### 7.3 Buyer Matching SQL repository-order acceptance fixture

The buyer-matching PostgreSQL assertion helper now seeds the canonical developer/project/property tables and executes the real repository `suggest()` method against four ranking fixtures. It checks the returned order, dispositions and preference scores, including unknown inventory evidence and a required city mismatch. The helper uses the isolated buyer-matching schema and is wired into the PostgreSQL acceptance runner. It remains NOT_RUN; runtime parity and query-plan performance are not established.

### 7.4 Full metric SQL/evaluator parity fixture

The buyer matching PostgreSQL helper now imports the production JS evaluator and checks every seeded repository result against its independent evaluation: disposition, required pass, all criterion status counts, evaluated/applicable totals, coverage, preference score and confidence. The static parity test guards this assertion list. Wired but NOT_RUN. Query plan/performance is a separate acceptance item and remains unmeasured.


### 7.5 Independent SQL projection required for parity

The repository now exposes a dedicated SQL-derived metric object. PostgreSQL acceptance compares that object—not the JS-enriched `matchingV2` field—to the JS evaluator. It includes all status counts and ranking metrics. NULL currency and whitespace-only city edge cases are guarded. Wired but NOT_RUN.


Searchability gate trims city before candidate query execution; whitespace-only city is treated as absent consistently with SQL/evaluator. Regression coverage is wired but NOT_RUN.

### 7.6 Migration 063 — per-property showing feedback

Migration 063 depends on the calendar event/property association from migration 057, showing integrity and attendance fields from migration 054, users/audit events, and the canonical workflow outbox tables. Migration 064 must follow 040 and expands its SQL event-type/entity constraints to admit the new feedback audit events. It creates versioned append-only feedback rows with a composite FK to `key_calendar_event_properties(event_id, property_id)`, a held-showing insert trigger, an event-state integrity trigger that prevents invalidating held evidence after feedback exists, and an immutable-history trigger. The application additionally serializes version increments by locking the parent showing and exact junction row. Calendar attendance correction now checks for existing property-feedback rows before changing the recorded attendance result.

**Acceptance required:** apply 054/057/063 in a fresh integrated schema, seed a lead/contact, responsible agent, completed held showing and at least two properties, then verify distinct reactions, version correction with reason, idempotent replay/conflict, FK rejection for an unlinked property, trigger rejection for a non-held showing, audit/outbox atomicity and rollback. Integrated fixture source is wired in `postgres-acceptance.mjs`; PostgreSQL execution remains NOT_RUN.

### 7.7 Migration 064 — workflow outbox allowlist extension

Migration 064 follows migration 040 and expands both the outbox event-type CHECK and event/entity CHECK to admit `calendar_event.property_feedback_recorded` and `calendar_event.property_feedback_corrected` for entity type `calendar_event_property_feedback`. Existing event types and entity mappings remain unchanged. This additive migration is required because the JS workflow registry alone cannot bypass the canonical PostgreSQL constraints.

The integrated acceptance fixture now applies the dependency chain 001/003/005/006/020/023/024/035/040/054/057/062/063/064 and seeds a completed held showing with multiple canonical properties. It checks independent reactions, correction versioning, replay/conflict, unlinked property rejection, append-only enforcement, held-showing trigger rejection and outbox rows. Wired but NOT_RUN.


## 10. Buyer feedback history lookup index — additive migration 065

| File | Primary change | Required prior objects / dependency | Classification and caution |
|---|---|---|---|
| 065_buyer_feedback_history_lookup_index.sql | Adds a property-leading composite index for buyer shortlist feedback-history lookups | 063 per-property feedback table; key_calendar_event_property_feedback(property_id,event_id,created_at,version,id) | Additive, guarded with IF NOT EXISTS. Supports the correlated buyer-history lookup's exact property filter and latest-per-property ordering. It does not replace the existing event/property/version uniqueness/index. |

The index is a source-level query-support hypothesis based on the correlated lookup shape. No EXPLAIN (ANALYZE, BUFFERS) or representative-volume benchmark has been run. Confirm planner selection and write overhead on disposable PostgreSQL before production adoption. Migration 065 is source-present only; no environment schema state is inferred.


## 9. Follow-up — migration 066 deal document register (2026-12-12)

The active feature branch now contains `066_deal_document_register.sql`. Static dependency review identifies:
- `key_deals` from migration 011;
- `key_users` from migration 003;
- `key_audit_events` from migration 005 (written by the repository in the same transaction);
- `key_crm_attachments` and its scan-state columns from migrations 034, 058 and related attachment extensions;
- PostgreSQL support for `gen_random_uuid()` and `hashtextextended()`, already used elsewhere in this schema/repository.

The migration adds three tables, supporting indexes and append-only triggers for document-item events. It does not seed a document catalogue. Its table definitions are additive and use `IF NOT EXISTS` for tables/indexes; the trigger function and triggers are replaced/recreated.

**Deployment boundary unchanged:** this migration has not been applied to PostgreSQL. The Event Core server package has no verified production migration command, and the broader SQL directory still has duplicate numbered prefixes and no canonical ordered manifest. Do not infer that numeric suffix 066 alone makes it safe to apply. A separately reviewed migration sequence/history reconciliation and PostgreSQL acceptance are still required. This is a static dependency note, not an execution result.


## 7. Event Core migration execution-path verification (2026-12-12)

A separate static check confirms:
- apps/event-core/server/src/server.mjs does not invoke a migration runner.
- apps/event-core/server/package.json defines start/test/worker/bootstrap scripts but no migration script.
- apps/local-admin/scripts/migrate-postgres.mjs reads apps/local-admin/docs/db/migrations only. It is guarded as an internal-only runner and is not an Event Core SQL runner.
- Therefore Event Core SQL assets, including 066_deal_document_register.sql, have no verified checked-in application path. Do not infer that the Local Admin runner covers them.
- No migration was executed. This finding is static only; no database was accessed.

Required next step: design a separately reviewed Event Core migration manifest/history runner after reconciling duplicate numeric prefixes and existing schema history. Do not simply add server/sql to the Local Admin runner; the two schema tracks are distinct and the existing Event Core migration inventory is not yet a safe ordered manifest.

## Current-main reconciliation — 2026-12-24

The dependency analysis above remains useful for understanding legacy candidate SQL and provenance, but the execution-path conclusions in §§6–10 are historical and are superseded by current main.

- Current main has 100 Event Core SQL assets across the active SQL root and deferred namespaces. The active manifest is contiguous and immutable at 001–025. The old 69-asset / 65-numbered-script count and duplicate prefixes refer to the 2026-12-11 feature-branch tree.
- Current main contains candidate Event Core server/src/migration-runner.mjs, migrations.manifest.json and npm run migrate. The runner is manifest/checksum/history guarded and requires a dedicated DATABASE_MIGRATION_URL, migration-role separation and explicit non-production confirmation. This is source presence only; no migration has been run and no database ledger was inspected.
- SQL beyond 025 is not implicitly active. Current main preserves PR151 donor SQL under sql/deferred/pr151/ (including 061_deal_developer_document_handoff.sql), PR154 donor SQL under sql/deferred/pr154/ (including 063–079 and draft 080), and PR168 donor collision material under sql/deferred/pr168/. These paths are provenance/deferred assets, not entries in the active manifest.
- PR #204's AP-01 branch-level correction moves calendar donor migrations into sql/deferred/ap01/ and preserves the active 001–025 range. PR #204 remains a candidate branch; do not describe that proposed path move as merged into current main unless live main confirms it.
- The PostgreSQL acceptance harness has separately documented stale assertions and remains NOT RUN / NOT VALIDATED. The presence of a runner or acceptance script is not proof that migrations have been applied or that fresh-install/upgrade acceptance passed.
- Local Admin's separate migration utility remains a separate schema track; it must not be treated as the Event Core migration runner.

**Disposition:** KEEP this dependency map as historical/static provenance; UPDATE its current-state interpretation only through this addendum. Use migrations.manifest.json and Release Control as the sole active sequence. No migration, database, test, Actions, runtime or deployment operation was performed.

## Current-main notification, calendar and outbox dependency correction — 2026-12-24 (G125)

The numbered rows in this document are historical branch-derived proposals, not an active execution sequence. Current `migrations.manifest.json` remains 001–025. The following candidate assets are deferred and must not be inferred active from their numeric prefixes:

| Candidate asset | Current path | Purpose / source dependency | Current status |
|---|---|---|---|
| 030 notification receipts | `sql/deferred/pr151/030_notification_receipts.sql` | `key_notification_receipts(actor_id, notification_key)` read-state store; FK to users | DEFERRED; not in active manifest |
| 031 workflow policies | `sql/deferred/pr151/031_crm_workflow_policies.sql` | First-response/lead-inactivity/task-overdue policy rows | DEFERRED; not in active manifest |
| 032 workflow engine | `sql/deferred/pr151/032_crm_workflow_engine.sql` | Workflow definitions, runs and persisted notifications; depends on users and audit | DEFERRED; not in active manifest |
| 035 calendar events | `sql/deferred/pr151/035_crm_calendar_events.sql` | Calendar event + attendee tables; depends on active leads/contacts/users | DEFERRED; not in active manifest |
| 036 reminder notifications | `sql/deferred/pr151/036_calendar_reminder_notifications.sql` | Actor-scoped in-app reminder rows; FK to calendar events/users | DEFERRED; not in active manifest |
| 040 workflow trigger outbox | `sql/deferred/pr151/040_workflow_trigger_outbox.sql` | Immutable audit-to-queue outbox; requires active queue 020 and audit append-only 006 | DEFERRED; not in active manifest |
| 054 showing integrity | `sql/deferred/pr151/054_crm_showing_integrity.sql` | Adds `event_purpose`, `responsible_agent_id`, `attendance_result` and interaction/event linkage | DEFERRED; not in active manifest |
| 057 calendar event properties | deferred candidate asset | Calendar-to-catalogue property links; depends on active catalogue 023 and calendar 035/showing extensions | DEFERRED; not in active manifest |
| 063 property feedback | `sql/deferred/pr154/063_calendar_event_property_feedback.sql` | Append-only per-property showing reactions | DEFERRED |
| 064 outbox feedback allowlist | `sql/deferred/pr154/064_workflow_outbox_property_feedback_events.sql` | Extends 040 event/entity constraints for property-feedback audit events | DEFERRED; requires 040 |

### Source-to-schema implications

- Notification list queries reference 030, 031, 032, 035, 036 and 054 in addition to active CRM tables. Because the repository executes its query branches with `Promise.all`, missing one required table/column rejects the entire list; it is not a graceful partial inbox.
- Calendar create/update source enqueues 24h/1h reminder jobs, but the calendar producer is not composed/routed by the current first slice. The registered worker handler inserts only in-app reminder rows, requiring 035/036; calendar showing/property source additionally requires 054/057 and catalogue 023.
- Workflow outbox migration 040 is deferred. The five trigger types have audit-row producers in source but no current calls to `appendAuditOccurrence` in manual lead, CRM interaction/task or lead-assignment repositories. The only other source call site is unmounted showing-feedback code and depends on 064 to admit its event types.
- Do not use the historical branch-derived order as an executable chain. Keep active manifest 001–025 as the only current migration sequence until the full deferred dependency registry is reconciled and explicitly approved.

Static inspection only; no migration, database, test, Actions, runtime or deployment operation was performed.

## Current-main deal lifecycle base migration correction — 2026-12-24 (G154)

The active manifest remains 001–025. Migration 011 creates the base key_deals table and is active. Migration 026_deal_lifecycle.sql is not in the active manifest; it remains under sql/deferred/pr151/. Migration 061_deal_developer_document_handoff.sql is a later extension and is also deferred under sql/deferred/pr151/. Migration 066_deal_document_register.sql remains under sql/deferred/pr154/. The lifecycle repository depends on the 026 event table; the document register depends on its 066 schema. Source presence, migration-runner presence and numeric filenames do not make these deferred DDL files active or applied. No target database ledger was inspected and no migration was executed.



## Current-main additive migration addendum — 2026-12-28 (029)

Migration 029, `029_system_bootstrap_audit_actor.sql`, follows the active 028 contact-identity migration in the Event Core manifest. It adds a constrained audit actor discriminator: existing and ordinary audit rows remain `actor_type=employee` with a required FK-backed `actor_id`; the one-time owner-operated first-administrator credential provision/activation events are recorded as `actor_type=system.bootstrap` with `actor_id=NULL`. The system actor is not an employee or authentication principal. The migration replaces the credential audit trigger so only the explicit first-admin bootstrap request sequence can use this actor, and only for an admin account. It is registered in the canonical manifest; it must be applied only by the separately authorized manifest runner against a reviewed non-production target. No target database migration is authorized or claimed by this source change.

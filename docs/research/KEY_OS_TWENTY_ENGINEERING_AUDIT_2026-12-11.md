# KEY OS — Twenty Engineering Reference Audit
Date: 2026-12-11
Branch reviewed: `feature/key-os-workflow-steps-integrated`
PR: #151
Scope: static source/tree review only. No tests, Actions, runtime environment or production database were used.

## Agent ownership
**Owner:** Twenty Integration Architect.
**Mandate:** identify engineering patterns already adopted in KEY OS, distinguish genuine gaps from duplicate work, and recommend the next bounded implementation slice. Twenty remains a reference, not a second codebase to port.

## Findings

### Already present in KEY OS

| Capability / pattern | Evidence | Assessment |
|---|---|---|
| Metadata-driven object registry | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/020_object_field_metadata.sql` | Implemented at schema level: object/field metadata, labels, types, settings, visibility/editability and positions. |
| Separate custom-field values | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/021_custom_field_values.sql` | Implemented as JSONB values linked to field and object metadata; physical domain tables remain authoritative. |
| Manager-created custom fields | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/object-field-metadata-repository.mjs` | Partial-to-implemented contract/repository: validates field types/options and presentation settings; runtime route/product UX must be assessed separately. |
| Logical relation metadata | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/022_object_relation_metadata.sql`, `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/023_record_relations.sql` | Implemented generic relation metadata and persisted record links. Generic relation rows do not themselves create arbitrary SQL foreign keys. |
| Saved views | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/022_crm_saved_views.sql` | Schema exists for personal/shared views and JSON definitions; end-to-end UI/permission semantics require separate verification. |
| Configurable record pages | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/037_object_page_layouts.sql`, `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/038_object_page_widget_configs.sql` | Schema exists for versioned layouts and widget instance config; do not infer a complete page-builder UX from schema alone. |
| Fixed domain aggregates | migrations 001, 011, 023–026 | Contacts/leads/deals and real-estate catalogue remain explicit relational tables rather than a fully generic EAV model. This is intentional and should be preserved. |

### Architectural conclusion
KEY OS has already adopted several useful metadata-driven CRM patterns associated with Twenty. The implementation is a hybrid: fixed relational tables for business-critical aggregates, metadata for extensibility and presentation, and JSONB for custom values/configuration. Do not replace this with a wholesale generic object store.

### Bounded technical concern to resolve next
The workflow action executor is currently an authorization/result contract, not a running executor. Static review found:
- `buildWorkflowActionDispatchCommand` expects normalized execution, step, effect and lease snapshots.
- `mapExecution` exposes `executionId`, registry snapshot/revision/fingerprint and status/revision.
- `claimNextStep` exposes `stepId`, `operation`, `config`, `effectKey`, status and revision.
- `mapEffect` exposes `effectKey`, provider/operation, idempotency capability/key, request fingerprint/payload, attempt count, status and post-mutation execution revision.
- The lease contract uses `jobId`, `workerId`, `attemptNumber`, `executionId`, `executionKey`, `expectedRevision`.
The object names appear compatible at the inspected boundaries, but the caller must refresh the lease and execution snapshot after every revision-bumping transaction; passing the pre-mutation lease will correctly fail fencing. No end-to-end orchestration was found in the worker.

### Runtime integration blocker
`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/background-worker.mjs` currently registers `system.noop.v1` and `calendar.meeting_reminder.v1`; it does not register `crm.workflow.execute.v1`. The executor contract explicitly performs no I/O and does not invoke provider adapters. Therefore workflow execution and provider dispatch must not be described as operational.

### Recommended Twenty-agent next task
Prepare a narrow integration design for registering the existing workflow job type with the existing worker and driving the current execution/step/effect repositories in the required transaction order. First map handler lifecycle, queue lease refresh, execution revision refresh and failure/unknown semantics. Do not add a second queue, a second worker framework, provider network adapters, credentials or automatic retries in this slice. No code change is authorized by this audit alone.

## Non-goals
- No wholesale Twenty source port.
- No second CRM core or generic-table rewrite.
- No duplicate event bus or queue.
- No claim that saved views, page layouts or workflow execution are fully production-ready.
- No tests or GitHub Actions were run.

<!-- Current main baseline notice (2026-12-14): this README describes the historical V46.x browser/localStorage prototype and its preserved UI assembly. The active CRM backend is server/ and its current composition/status is documented in ../../../../docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md. Do not treat this historical browser prototype as the canonical CRM runtime. -->

# KEY OS V46.3 Work Queue Refactor Candidate — internal candidate

This is a conservative simplification branch based on the V45.9 Agent Command Fix baseline. The V45.9 archive is preserved separately and is not overwritten.

## Product contract
- One simple client workflow: record a contact by voice or text, review/edit it, save it, and see the next action.
- One shared browser speech-recognition controller for the event-result sheet and client-card voice input.
- Keep the basic client needs extractor only as a guarded experiment; it must not silently overwrite existing confirmed values.
- Keep Event Core as the sole source of truth for workflow transitions.
- Keep localStorage explicitly prototype-only; do not enter real personal data.

## Removed from the active build, preserved under `deferred/`
- V44 automatic activity classification and event suggestion/execution.
- V45.1 semantic object linking.
- V45.2 objection extraction.
- V45.5 extended requirement history.
- V45.6 requirement decision log.

These modules are excluded from the active assembly, not irreversibly deleted. Restore only with an explicit product case and dependency review.

## Build and checks
```bash
python3 build/build.py
python3 tests/test_cleanup_integrity.py
node tests/test_runtime_smoke.cjs
node tests/test_agent_command_regression.cjs
node tests/test_voice_controller.cjs
node tests/test_event_result_sheet.cjs
```

## Release status
`INTERNAL_ONLY` for production use. Project owner reports that manual browser QA of the core workflow passed: voice/text entry, transcript editing, saving, reopening the client card, duplicate checks, and microphone/unsupported-browser fallback checks. Automated tests pass as listed above. This owner-reported manual result is recorded separately from automated verification.

This does **not** authorize production use: the persistence adapter is localStorage-only and is not suitable for real client personal data. Server persistence, auth/RBAC, multi-user synchronization, production AI, mobile/device matrix testing, and full production QA remain unresolved. V45.9 remains preserved as the rollback baseline.


## Marketing attribution integration candidate (KEY × K15)
The core now accepts structured UTM attribution, Yandex click ID, landing page, external form provider/submission identifiers, interest type, first-touch and last-paid-touch fields. See `MARKETING_ANALYTICS_INTEGRATION_SPEC.md` for the canonical inbound contract, field mapping, and production blockers. Regression checks cover UTM normalization and first-touch preservation.

Important: this remains `INTERNAL_ONLY`. The current persistence adapter is localStorage-only. No external form, Yandex Metrica, server, or production CRM connection is configured by this change. Do not store real client personal data in this prototype.


## Server-side marketing ingress candidate (not deployed)
The `server/` directory contains a Node.js/PostgreSQL reference implementation for receiving signed external-form webhooks, validating attribution, preserving first-touch and last-paid-touch, and deduplicating submissions by provider + submission ID. It is not yet connected to the real form provider, production database, Yandex Metrica, or an external CRM. The production CRM and form provider must be identified before provider-specific adapters can be completed. See `server/README.md` and `server/ACCEPTANCE_TESTS.md`. Do not store real client data in the browser-only prototype.

## V46.2 candidate change

The client list filtering logic is extracted to `keyFilterPrototypeClients` and covered by runtime regression checks. See `audit/KEY_OS_V46_2_Client_Filtering_Refactor.md`. This candidate remains internal-only.


## Current candidate

V46.3 extracts the work queue projection into a pure helper. Status remains INTERNAL_ONLY. See `audit/KEY_OS_V46_3_Work_Queue_Refactor.md` and `RELEASE_DECISION_AND_NEXT_GATE.md`.


## V46.4 change
Pure client phone duplicate detection is extracted as `keyHasDuplicatePrototypeClientPhone`. See `audit/KEY_OS_V46_4_Architecture_Inventory_and_Phone_Duplicate_Refactor.md` for the component responsibility map and release limits.

## V46.6 candidate change

The first-task object projection for newly created leads is extracted into the pure helper `keyBuildPrototypeLeadFirstTask`. Regression coverage protects task/client/agent linkage, showing duration, contact details, SLA metadata, date aliasing, and the existing schedule-conflict behavior. See `audit/KEY_OS_V46_6_Lead_First_Task_Projection.md`. The candidate remains `INTERNAL_ONLY`; browser QA has not been performed for V46.6.


## V46.7 voice integration and interpretation candidate

V46.7 is a separate candidate layered on V46.6. It fixes callback/state synchronization between the shared browser speech controller and client-card composers, adds transcript self-correction/conflict flags, and defers semantic field updates when the transcript needs review. See `audit/KEY_OS_V46_7_Voice_Integration_and_Intelligence.md`. The browser speech engine remains the transcription provider; model-backed audio transcription is not yet connected. Keep this candidate `INTERNAL_ONLY`.

## V46.8 cloud voice transcription candidate

V46.8 layers an optional server-side transcription route over V46.7. It records with `MediaRecorder` only when the host explicitly enables `window.KEYVoiceCloudConfig`; otherwise the existing browser speech-recognition route remains in use. Audio is sent as a bounded raw upload to `/api/voice/transcribe`, transcribed server-side, and returned as text for the existing review-first pipeline. Event Core workflow state is not changed by transcription itself.

Security gates: the provider key stays server-side; the route rejects unauthenticated requests before buffering audio; the service defaults to `127.0.0.1`; the host must provide authenticated session/CSRF controls via a trusted reverse proxy before browser cloud mode can be enabled. Audio/transcripts are not persisted by this route. Tests use a mocked provider and simulated MediaRecorder; no live API, real microphone, or device/browser QA has been performed. See `server/README.md` and `audit/KEY_OS_V46_8_Cloud_Voice_Integration.md`. Status remains `INTERNAL_ONLY`.


## Task resource scope (internal-only)

`server/src/task-scope-repository.mjs` provides bounded list/read/status-update queries scoped through the task's linked lead assignment. Tasks without a linked lead are excluded until contact/team ownership policy is approved. The repository is not connected to HTTP routes; do not treat it as production authorization. Unit coverage is in `server/tests/task-scope-repository.test.mjs`.


## V46.8 append-only audit hardening — 2026-10-21

Migration `server/sql/006_audit_append_only.sql` adds database triggers that reject UPDATE, DELETE, and TRUNCATE operations against `key_audit_events`. The PostgreSQL acceptance harness includes assertions for these cases, but the live PostgreSQL test has not been run in this environment. The full root test command has intermittently timed out in different existing scripts; see `AUDIT_APPEND_ONLY_HARDENING_REPORT.md`. Status remains `INTERNAL_ONLY`.


## PostgreSQL 16 acceptance safety runner (2026-10-26)

Use `npm run test:postgres:safe` rather than invoking the destructive acceptance harness directly. The runner requires explicit opt-in, loopback connection, exact disposable database/user names, a live PostgreSQL 16 server, an empty `public` schema, and no stale `keyos_it_*` schemas. This guard was unit-tested, but live PostgreSQL acceptance remains **NOT RUN** in the current environment. See `../../docs/POSTGRES16_VERTICAL_SLICE_PREPARATION_2026-10-26.md`.

# KEY OS — booking and deal lifecycle acceptance audit
**Audit date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static inspection of deal command repository, lifecycle repository, Event Core HTTP routes, runtime composition, migrations 011/025/026/056/060/061, deal PostgreSQL assertion fixture and PostgreSQL acceptance migration sequence. No tests, SQL or runtime processes were executed.

## 1. Executive conclusion

The booking and lifecycle implementation contains meaningful domain safeguards, but the current PostgreSQL acceptance harness does not apply the full schema required by its own deal assertion fixture. It skips migrations **025, 026 and 061** while invoking `assertCanonicalDealEntity`, which expects their schema and lifecycle semantics. In addition, the fixture attempts a lifecycle transition that the current state machine explicitly rejects.

This is a **confirmed acceptance-harness defect / test-evidence gap**, not proof that production booking is broken. It must be repaired before the deal PostgreSQL scenario can be treated as valid evidence.

## 2. Booking command — source-present controls

`deal-repository.mjs` implements a transaction-capable booking command:
- actor identity is supplied by the trusted server-side principal; HTTP does not accept `actorId` or `contactId`;
- actor and booking agent are reloaded from `key_users` under share locks; the booking agent must be active and have role `agent`;
- lead is locked `FOR UPDATE`; canonical contact identity is resolved from that lead rather than request input;
- explicit creation-policy callback is mandatory; runtime currently allows a manager to book on behalf of the agent responsible for the lead;
- if a property ID is supplied, property and project are locked, property must be `available`, and project must be `active|completed`;
- deal insertion and property transition `available → reserved`, property history and audit are in one transaction;
- actor/key advisory lock serializes retries; same payload returns original deal and changed payload conflicts;
- booking audit completeness is checked on replay.

`crm-http.mjs` mounts manager-only `POST /api/crm/leads/:leadId/deals`, requires mutation-request verification, rejects query strings and unknown body fields, and derives actor/lead IDs from authenticated route/principal. GET deal listing delegates to the deal scope repository.

**Important distinction:** the property reservation path is transactional and rechecks availability while holding a row lock. UI availability alone is not trusted.

## 3. Lifecycle — source-present controls and agreed business semantics

`deal-lifecycle-repository.mjs`:
- validates active agent/manager principal and UUID;
- enforces lead ownership for agents and agency-wide access for managers;
- locks deal and lead rows for transitions;
- uses append-only ordered lifecycle events and a unique actor/idempotency-key constraint;
- validates allowed transitions against a frozen state graph;
- makes idempotent replay payload-sensitive and rechecks current record scope; signed-contract replay also rechecks manager role and named action permission;
- requires a past `signedAt` timestamp for `contract_signed`; allows no attachment, consistent with developer-owned legal-document handling;
- when signed-contract evidence is attached, requires an available, clean-scanned attachment belonging to that deal;
- completion moves a reserved property to `sold`; cancellation returns it to `available`; history and audit are written in the same transaction;
- refuses terminal-state transitions except cancellation from non-terminal states.

Runtime composition injects `authorizeConfirmSigned` using manager role plus `deal.contract.confirm_signed`. Event Core HTTP lifecycle POST requires CSRF/mutation verification, strict body fields and signed-date shape.

Business meaning remains: `contract_signed` is the commercial `won` milestone; registration and completion are later milestones. Developer legal team performs legal document preparation and registration; KEY OS tracks the operational handoff and status.

## 4. Confirmed PostgreSQL acceptance harness defects

The inspected `tests/postgres-acceptance.mjs` fresh-schema sequence applies:
- `011_crm_deals.sql`;
- `056_deal_signed_contract_evidence.sql`;
- `060_deal_signed_contract_optional_evidence.sql`;
but does **not** apply:
- `025_canonical_booking_inventory.sql` — adds `key_deals.project_id/property_id`, canonical property/project FK constraints and deal booking audit trigger;
- `026_deal_lifecycle.sql` — creates `key_deal_lifecycle_events`, append-only guards and initial `booking_confirmed` seed trigger;
- `061_deal_developer_document_handoff.sql` — expands allowed lifecycle statuses for explicit developer handoff milestones.

Yet the same harness calls `assertCanonicalDealEntity`, which:
- uses the booking repository that selects/inserts `project_id` and `property_id`;
- expects exactly one `deal.booked` audit event;
- calls lifecycle transitions and queries lifecycle events;
- checks signed-contract evidence behavior and lifecycle append-only constraints.

Therefore the fresh-schema test path, as currently authored, lacks schema prerequisites for the assertion function. The deal scenario cannot be considered a valid passing acceptance path on the migration sequence shown. This finding is based on static source comparison; no PostgreSQL execution was attempted.

## 5. Confirmed lifecycle fixture/state-machine mismatch

Current transition graph in `deal-lifecycle-repository.mjs`:
- `booking_confirmed → documents_preparation` is allowed;
- `documents_preparation → documents_requested` only;
- `documents_requested → documents_received`;
- `documents_received → mortgage_approval | documents_handed_to_developer`;
- `mortgage_approval → documents_handed_to_developer`;
- `documents_handed_to_developer → contract_preparation`;
- `contract_preparation → contract_signed`.

However, `deal-postgres-assertions.mjs` attempts:
1. `booking_confirmed → documents_preparation`;
2. immediately `documents_preparation → contract_preparation`.

The second transition is rejected by the current graph. The fixture therefore does not represent the current approved handoff flow. The unit test `deal-lifecycle-repository.test.mjs` separately asserts the correct handoff graph, so the static inconsistency is visible across test layers.

Do not weaken the production state graph to make the stale fixture pass. Update the fixture to exercise the required path through document request/receipt and developer handoff (and optional mortgage approval), then contract preparation.

## 6. Other evidence limitations

- `deal-repository.test.mjs` contains only constructor/invalid-input checks; it does not exercise a successful booking, concurrency, availability conflict, rollback or authorization policy.
- `deal-lifecycle-repository.test.mjs` currently covers input validation and transition graph assertions, but not a full successful transactional transition.
- `deal-postgres-assertions.mjs` is rich in intended assertions (booking idempotency, append-only facts, signed-contract permissions, optional evidence, property status effects), but is undermined by the migration omissions and stale transition sequence above.
- No dedicated `crm-http.test.mjs` booking/lifecycle route acceptance was found in the inspected source.
- No concurrent two-actor / two-lead attempt to reserve the same property is shown in the fixture; add one to prove exactly one booking wins and the losing transaction leaves no deal/audit residue.
- Migration 025's audit trigger and repository's audit replay check are designed to work together; acceptance must apply migration 025 rather than manually bypassing the trigger.
- Migration 061 is required to validate the current legal handoff status set, not just the earlier lifecycle model.

## 7. Required repair order (not performed)

1. Repair the isolated PostgreSQL harness migration list to apply 025, 026 and 061 in the correct dependency order. Keep the existing 056 → 060 optional-evidence evolution and ensure 061 follows lifecycle creation.
2. Update `deal-postgres-assertions.mjs` to follow the current handoff graph. Do not remove the required handoff to accommodate old test steps.
3. Add repository-level tests for successful booking, property-unavailable conflict, project/property mismatch, manager/assigned-agent policy, idempotent replay and changed-payload conflict.
4. Add concurrent booking test against the same property using independent pool connections; assert exactly one reservation/deal and no partial side effects.
5. Add rollback tests for property-history/audit/lifecycle failure.
6. Add Event Core HTTP tests for manager-only booking, CSRF, unknown body fields, actor/lead spoofing rejection, lifecycle scope, signed-contract manager/action gate and idempotent replay.
7. Only after the above are authored, run isolated PostgreSQL acceptance and focused unit/HTTP tests once CI quota is restored and user authorizes test execution.

No production code, SQL migration, lockfile, workflow or test file was changed during this audit. No tests or GitHub Actions were run.

## 8. Status

- Booking domain repository: **SOURCE_PRESENT / PARTIAL_TEST_COVERAGE**.
- Property reservation transaction: **SOURCE_PRESENT / NOT_RUNTIME_VERIFIED**.
- Deal lifecycle state machine: **SOURCE_PRESENT / UNIT_GRAPH_ASSERTION_PRESENT**.
- Signed-contract `won` milestone and optional evidence: **SOURCE_PRESENT**.
- Developer handoff lifecycle: **SOURCE_PRESENT / MIGRATION_061_REQUIRED**.
- PostgreSQL deal acceptance: **INVALID_AS_CURRENTLY_WIRED** (missing migrations and stale transition path).
- Booking/lifecycle HTTP acceptance: **NOT_VERIFIED / FOCUSED_TEST_GAP**.
- End-to-end real-estate sales journey: **NOT_ACCEPTED**.

## 9. Superseding corrections and document workflow audit — 2026-12-12

This section supersedes stale source descriptions in sections 2 and 3 above where they conflict with the current active branch. The historical harness defects in sections 4–7 remain static findings until the fixture is repaired and accepted.

### Booking and inventory corrections
- The current deal-repository.mjs is identity-only for canonical property/project references. It no longer locks or mutates developer inventory, checks availability as a booking authority, writes reserved, or records property status history. KEY OS records the manager's report of a developer-confirmed booking; it does not reserve the unit.
- The current deal-lifecycle-repository.mjs has no property inventory writes or availability gates. Completion/cancellation are agency-side lifecycle facts and do not change developer catalogue status.
- Therefore the old statements in sections 2 and 3 describing KEY OS reservation transactions, available → reserved, completed → sold and cancelled → available are historical and must not be used as current implementation claims.

### Document and legal-processing corrections
- Migration 060 supersedes migration 056's earlier mandatory signed-contract evidence constraint. A copied signed contract is optional. Developer legal teams own legal document processing and registration; KEY OS tracks agency-side handoff and commercial milestones.
- contract_signed requires a past signedAt and manager authorization. Optional evidence must belong to the deal and be available/clean-scanned with hash and scan metadata. Generic manager attachment review is optional and is not a legal approval gate.
- Generic attachments appear in the deal card, but no typed document checklist, required-file matrix, missing-document visibility, pack completeness, document owner or developer receipt acknowledgement is implemented. documents_received and documents_handed_to_developer currently record status + optional note only.
- This is a potential agency-process capability gap, not authorization to create a parallel legal system. No document types, transition gates or retention policy should be inferred.

Current source references: deal lifecycle repository 34e41be11b948b99648176732bc85c729b064379; attachment repository a4108e4f325bf8afdb7679156a1f1f36c475f42e; Local Admin bcf9766a8907c87a1ecb15cc6ed0741aca84c10a; migration 060 a1926c1a5ae3ccfbba6a75e6b205ddb95d003f97; migration 061 4779db1aad0e1048caa249931312e43a0b8d088a.

No code changes, tests, CI, PostgreSQL, browser or deployment acceptance were performed as part of this update.

### Follow-up UI data-quality correction — 2026-12-12

Local Admin now leaves the actual contract-signing date blank until the manager enters it, rather than silently pre-filling the current time. Lifecycle history displays both the actual signed date (signed_at) and the separate time the agency recorded the milestone (created_at). This preserves the distinction between the underlying event and its later CRM entry. Source SHA: bcf9766a8907c87a1ecb15cc6ed0741aca84c10a. Static source verification only; browser acceptance NOT_RUN. No tests or CI run.


## Current-main reconciliation — 2026-12-24

This audit is a static snapshot of feature/key-os-phase2-won-milestone-ui. Current main contains deal-lifecycle-repository.mjs and its unit test (exact source blobs from PR151 history), but migration 061 remains under sql/deferred/pr151/. first-slice-crm-runtime.mjs does not compose the deal-lifecycle repository; crm-http.mjs has no deal-lifecycle routes; and the current main Local Admin app.js does not contain the PR151 developer-handoff UI. The source is present, but the booking/deal/document workflow is not an operational main feature.

PR #151 is CLOSED / UNMERGED; its head is an ancestor of the multi-parent main integration, but this does not mean the whole PR was merged or accepted. The developer handoff V1 domain boundary remains: developer legal teams own legal preparation, review and registration; KEY OS tracks agency-side operational handoff. Migration 061 and attachments remain deferred; no file upload, signed-contract evidence workflow or manager-confirmed won lifecycle is mounted.

The audit's PostgreSQL fixture defect remains a branch-specific static finding. No tests, PostgreSQL, browser, Actions or runtime acceptance was run. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

## Current-main migration dependency supplement — 2026-12-24 (G154)

The 2026-12-24 current-main reconciliation above names migration 061 as deferred; the base lifecycle dependency must also be explicit. Migration 011 (base key_deals table) is active in manifest 001–025. Migration 026_deal_lifecycle.sql, which creates key_deal_lifecycle_events and its append-only/seed behavior, is under sql/deferred/pr151/ and is not active. Migration 061 is a later lifecycle status extension and is also deferred. Therefore the lifecycle repository cannot be considered DB-operational merely because its source and unit test are present. No deal lifecycle route, BFF/UI handoff path or current-main acceptance is established. No migration, database, test or runtime was run.


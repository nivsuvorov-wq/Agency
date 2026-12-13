# KEY OS — signed-contract confirmation design

**Date:** 2026-12-11  
**Status:** source implementation present on the feature branch; static inspection completed; unit, PostgreSQL, browser and migration acceptance pending  
**Branch:** feature/key-os-workflow-steps-integrated

## 1. Decision

Do not create a new deal lifecycle table, contract aggregate, document store or workflow. KEY OS already has:
- immutable canonical booking identity in key_deals;
- append-only key_deal_lifecycle_events with booking_confirmed → documents_preparation → mortgage_approval / contract_preparation → contract_signed → registration → completed;
- a deal lifecycle repository and GET/POST /api/crm/deals/:id/lifecycle route;
- private CRM attachments with parent_type='deal', role-aware access and scan state.

The source gap described in this historical design has since been closed: signed_at is mandatory, evidence_attachment_id is optional, the API accepts no-file confirmation, and manager review status does not gate the signed milestone. See migration 060 and the scope-correction document linked above.

**Implementation status:** the existing lifecycle command and event row were extended. Do not implement this historical plan a second time or create another entity.

## 2. Source inspection and correction to prior audit

Inspected on the current feature branch:
- server/sql/026_deal_lifecycle.sql
- server/src/deal-lifecycle-repository.mjs
- server/src/crm-http.mjs (lifecycle route)
- server/src/first-slice-crm-runtime.mjs
- server/sql/034_crm_attachments.sql
- server/src/crm-attachment-repository.mjs
- server/src/crm-sales-analytics-repository.mjs
- server/sql/011_crm_deals.sql
- server/sql/005_crm_audit_events.sql and 006_audit_append_only.sql.

The earlier booking lifecycle audit's statement that no lifecycle status/table exists was incorrect. Migration 026 and repository already implement it. The earlier recommendation to introduce a separate lifecycle event/table is superseded. This design is the corrected current source of truth.

Static source review only. No tests, migrations, live DB, browser or deployment acceptance were run.

## 3. Existing behavior and exact gap

### 3.1 Existing event contract

key_deal_lifecycle_events is append-only and stores:
- deal_id and per-deal sequence_no;
- actor_id;
- from_status / to_status;
- optional note;
- idempotency_key;
- created_at.

Migration 026 seeds booking_confirmed automatically when key_deals is inserted. Existing deal rows remain immutable; lifecycle is represented by appended events.

### 3.2 Existing transition behavior

deal-lifecycle-repository.mjs validates active agent/manager, checks agent scope against the currently responsible lead, enforces an allowed transition graph, locks the deal, appends the next event and mirrors the event to key_audit_events.

The current generic transition accepts only toStatus, note and idempotencyKey. It permits contract_signed without any contract evidence. The route similarly accepts only idempotencyKey, toStatus and note.

### 3.3 Existing attachment behavior

Migration 034 and crm-attachment-repository.mjs support attachments linked to deals. A file reaches state=available only after size/hash and clean scan conditions. The attachment's verified/scanned state is technical storage/security verification, not legal confirmation of signatures.

The attachment repository permits managers to access any deal attachment and agents to access deals whose lead is assigned to them. Storage adapter is injected; default first-slice composition disables storage.

### 3.4 Existing analytics semantics

Sales Analytics reads the latest lifecycle event. It currently counts only lifecycle status completed as completed_deals/leads_completed. It treats contract_signed and registration as active bookings/stages.

Owner rule: the deal becomes won only after a signed contract is confirmed. Therefore contract_signed is the first won point; registration and completed are post-win fulfilment stages, not prerequisites for winning. The analytics read model currently does not expose that won definition explicitly. This should be corrected in the existing Sales Analytics projection without adding a separate analytics subsystem or another stored status.

## 4. Minimal change to existing contract

### 4.1 Extend the lifecycle event

Add two nullable columns to key_deal_lifecycle_events:
- evidence_attachment_id UUID, FK to key_crm_attachments(id), ON DELETE RESTRICT;
- signed_at timestamptz (or date if the agency only needs a calendar date; choose timestamptz to preserve explicit timezone).

Constraints:
- to_status='contract_signed' requires signed_at; evidence_attachment_id is optional and, when present, references a clean available attachment from the same deal;
- all other to_status values must have both fields NULL in this first slice;
- event remains append-only;
- do not store document bytes, document contents, client PII or passport/bank details in the event/audit JSON.

If the current migration order places 026 before 034, add this as a new forward migration after 034 rather than modifying historical migration 026. Confirm actual migration runner ordering before implementation.

### 4.2 Extend the existing command

Extend transition(principal, dealId, input) to accept:
- idempotencyKey;
- toStatus;
- note (existing);
- evidenceAttachmentId (optional only for contract_signed);
- signedAt (required only for contract_signed).

When toStatus is contract_signed, within the same DB transaction:
1. Lock the deal and current lifecycle event as today.
2. Verify transition graph allows contract_preparation → contract_signed.
3. If evidenceAttachmentId is supplied, load the attachment row FOR UPDATE and verify it belongs to the target deal, is available, has scan_result='clean', has a server SHA-256 and scanned_at. Do not require review_status='approved'; internal review is optional and is not legal approval.
4. Verify caller has explicit deal.contract.confirm_signed authorization. Default deny. Recommended first release: manager-only permission until the owner approves whether a transaction coordinator or responsible agent can confirm.
5. Validate signedAt and ensure it is not an implausible future date; retain the exact signed date separately from event created_at (confirmation timestamp).
6. Insert lifecycle event with evidence_attachment_id and signed_at, append a minimal audit event, commit atomically.

For all other transitions, reject unexpected evidenceAttachmentId or signedAt instead of silently ignoring them.

### 4.3 Idempotency

The current idempotency replay comparison must include evidenceAttachmentId and signedAt. Reusing the same key with a different document/date must return 409. A duplicate exact request returns the original event and must not append another audit event.

### 4.4 Attachment retention

If the agency chooses to retain a copy as optional supporting evidence:
- attachment delete command must reject deletion if the attachment is referenced by a contract_signed lifecycle event;
- enforce this in the repository and preferably with a DB guard against soft-delete of a referenced attachment;
- no replacement/removal command in this first slice;
- correction requires a separate append-only correction/supersession procedure and explicit approval.

A hard FK alone does not prevent the existing soft-delete state transition, so the repository/DB guard is required.

## 5. Won semantics without another status

Do not add a new stored status named won.

Define a derived deal outcome:
- not_won: latest lifecycle status is before contract_signed;
- won: latest lifecycle status is contract_signed, registration or completed;
- cancelled: latest lifecycle status is cancelled (retain cancelled as a separate outcome, not won).

This means:
- booking_confirmed is not won;
- documents_preparation is not won;
- mortgage_approval is not won;
- contract_preparation is not won;
- contract_signed is won;
- registration remains won;
- completed remains won and also represents final operational completion;
- cancellation is never won in the current projection.

Update the existing Sales Analytics SQL/read model to expose the won count and use it in sales conversion/agent won reporting. Keep completed_deals as the separate operational completion count if the UI needs it; do not relabel completed as won. Do not infer won from property sold status, booking, file upload, Finance commission basis, or cash receipt.

Do not automatically overwrite a lead's status to won when one deal is signed: one lead may have multiple deals. If a lead-level roll-up is needed, define it separately as “has at least one won deal” and preserve other open deals.

## 6. Permissions

Existing lifecycle route currently relies on authenticated principal + verifyMutationRequest; repository checks agent/manager role and agent assignment but does not call the general authorizeAction permission callback.

For contract signature confirmation:
- add an explicit authorization callback to createDealLifecycleRepository;
- compose it in first-slice-crm-runtime using authRuntime.authorizeAction(principal, 'deal.contract.confirm_signed', {resourceType:'deal',resourceId});
- fail closed if callback is absent or false;
- recommended default: only manager role may receive this permission in the initial release. Keep policy configurable through the existing authorization service; do not hardcode a broad new role system.
- read access remains existing deal scope; signing confirmation is a distinct privileged action.

## 7. HTTP/API contract

Keep the existing endpoint:
POST /api/crm/deals/:dealId/lifecycle

Existing fields remain. For toStatus='contract_signed', require:
- idempotencyKey: string;
- toStatus: 'contract_signed';
- evidenceAttachmentId: optional UUID;
- signedAt: ISO-8601 timestamp;
- optional note.

For all other statuses, evidenceAttachmentId and signedAt are forbidden. Do not accept client-supplied actor ID; actor comes from trusted principal.

Return the existing event shape, adding evidenceAttachmentId and signedAt. Never return storage keys or permanent public URLs. Download remains through the existing authorized attachment route.

## 8. Analytics and UI

- Existing deal timeline displays the contract-signed event and links to the existing attachment detail/download path subject to access.
- Add an explicit “Подтвердить подписание” action only when deal is at contract_preparation and the actor has permission.
- Require entering the signed date. Allow the manager to optionally attach a clean, available file already linked to the deal; do not make upload or manager review a prerequisite.
- Confirmation UI must clearly say this is an attestation that required parties signed, not merely file upload.
- After success, show deal outcome “Выиграна” from derived won semantics; the lifecycle continues through registration and completed.
- Existing Sales Analytics should report won at contract_signed or later, not only at completed.
- No separate contract management workspace, document subsystem or pipeline.

## 9. Required tests

Repository:
- cannot transition to contract_signed without signedAt;
- rejects attachment from another deal, another parent type, unavailable, quarantined, rejected or deleted attachment;
- denies user without deal.contract.confirm_signed permission;
- manager/authorized confirmer succeeds;
- event and audit write atomically;
- exact duplicate returns original event;
- same idempotency key with changed attachment/date returns 409;
- concurrent confirmation yields one event;
- later registration/completed transitions preserve won outcome;
- cancellation never counts as won.

Attachment:
- referenced signed-contract attachment cannot be soft-deleted;
- unrelated deal attachment can still be deleted under existing policy;
- no evidence can be attached from another deal.

HTTP:
- contract_signed payload requires signedAt and accepts an optional valid evidenceAttachmentId;
- non-contract_signed payload rejects those fields;
- actor ID cannot be supplied by client;
- CSRF/mutation guard remains required.

Analytics:
- contract_preparation is not won;
- contract_signed, registration and completed count as won;
- completed remains separately counted as final completion;
- cancelled is excluded from won.

Run unit tests and PostgreSQL 16 acceptance on a disposable DB. Live PostgreSQL acceptance and browser/runtime acceptance are currently not established by this source audit.

## 10. Explicitly out of scope

- new deal/contract/document aggregate;
- new lifecycle table;
- generic workflow engine or scheduler;
- automatic legal document recognition/OCR/AI;
- automatic signature verification with third-party e-signature;
- contract cancellation/amendment/supersession flow;
- post-signature cancellation, refunds and inventory compensation;
- changing booking creation or lead funnel;
- Avito integration (deferred).

## 11. Implementation sequence

1. Reconcile this corrected design with the existing lifecycle implementation and current migration order.
2. Add forward migration after attachment schema for evidence reference/date and integrity guards.
3. Extend existing lifecycle repository, authorization composition and HTTP payload validation.
4. Harden attachment deletion against referenced signed-contract evidence.
5. Update existing Sales Analytics derived won projection and existing deal timeline/action.
6. Add repository/HTTP/PostgreSQL/UI tests.
7. Do not deploy or mark production-ready until full acceptance and release gates pass.

## 12. Owner-approved V1 — manual document review

The owner explicitly deferred AI/OCR/document understanding. It is not part of the first release.

### 12.1 Exact sequence

1. **Developer status:** the agent records a trusted update from the developer that signing has occurred.
2. **Manager confirmation:** a manager with `deal.contract.confirm_signed` records the commercial `contract_signed` milestone and the signing date.
3. **Optional evidence:** the manager may reference a clean, available file already attached to the deal if the agency has a legitimate reason to retain it. Internal attachment review is not required.
4. **Won:** the existing lifecycle event `contract_signed` is the first point at which the deal is considered won. No contract copy is required.

The agent may upload and view attachments in their assigned deal scope. The agent cannot confirm signing, move the deal to `contract_signed`, or mark it won. A rejected/incorrect document simply remains unconfirmed; do not add another deal status for review/rejection.

### 12.2 Minimal source changes

- Add nullable `evidence_attachment_id` and `signed_at` to the existing append-only `key_deal_lifecycle_events` in a forward migration after migration 055.
- Migration 060 relaxes the historical evidence constraint: signed_at remains mandatory for new `contract_signed` events, while evidence_attachment_id is optional. Other lifecycle events must keep both fields NULL. The attachment foreign key and same-deal technical validation remain.
- Extend the existing lifecycle repository command to validate the attachment belongs to the same deal and is `available`, require the manager-only named action, and include evidence/date in idempotency comparison and audit.
- Extend the existing lifecycle HTTP payload; do not add a new endpoint or aggregate.
- Prevent soft deletion of an attachment referenced by a signed lifecycle event.
- Keep the existing private attachment storage and authorized download route.

### 12.3 Important implementation gap found during source reconciliation

The current source now contains the ClamAV INSTREAM scanner, server-side content validation, SHA-256 verification, quarantine promotion and stale-scan recovery. The active Event Core server also contains optional S3 runtime wiring; storage remains disabled by default and production S3/ClamAV provisioning plus PostgreSQL/S3/ClamAV end-to-end acceptance are not established. Keep uploads disabled until those gates pass. This technical security gate applies only when the agency elects to retain files; it is not a legal approval workflow.

The Local Admin `app.js` currently has deal lifecycle display but no attachment upload/list/download UI. The UI should be added inside the existing deal record page only after the clean-scan path is established. Do not create a separate document workspace.

### 12.4 Explicitly deferred

- AI/OCR/LLM review and provider selection.
- AI review records, AI-specific states, prompts, queues or workers.
- Automatic legal validity/signature authenticity decisions.
- New contract/document aggregate or second attachment store.
- Generic workflow engine expansion.
- Contract amendment, supersession, cancellation and inventory compensation flows.
- Avito integration.

AI may be reconsidered only after manual review has real usage evidence and a demonstrated workload/error problem. It remains advisory; the manager remains the decision-maker.

### 12.5 Verification boundary

The source changes in this branch are implementation work in progress. No tests, PostgreSQL acceptance, browser acceptance, migrations against a live database, production deployment or production readiness are claimed.

## 13. Sales outcome semantics aligned with the signed-contract milestone

The existing Sales Analytics read model now derives `won_deals` / `leads_won` from the existence of the manager-confirmed `contract_signed` lifecycle event by the report period end. The timestamp used for CRM win attribution is the lifecycle event's `created_at` (manager confirmation); `signed_at` remains the contract's stated signing time. `completed_deals` continues to mean the later current lifecycle state `completed`. The Local Admin sales panel distinguishes these measures and the agent result table exposes `won` separately from `completed`.

No new outcome status, aggregate or table was introduced. The analytics change is source-only and has not been run against PostgreSQL or browser acceptance.



## Superseding owner decision — developer legal handoff (2026-12-11)

KEY OS serves one internal agency. The developer has its own legal structure and owns legal preparation, document review and registration. The agency's manager confirms the commercial signing milestone from a trusted developer status/update; this is not legal review.

The corrected contract-signed rule is: signed_at is mandatory; evidence_attachment_id is optional. When an attachment is supplied, it must belong to the same deal and be technically available, malware-clean and SHA-256 verified. review_status is not a gate. The existing manager-only deal.contract.confirm_signed permission remains a commercial control. A deal can become won without copying the signed contract into KEY OS.

Migration 060 replaces the earlier mandatory-evidence check while preserving the foreign key, append-only lifecycle event, idempotency comparison and optional evidence retention guard. The manager review queue remains an optional internal completeness check for files the agency chooses to retain. No code change is authorized to bypass technical scanning or scoped file access.

This owner decision supersedes any earlier section in this document that says every signed contract must have an attachment or that a manager must approve the attachment before contract_signed.

## Current implementation reconciliation (2026-12-11)

The following source state was re-verified on feature/key-os-workflow-steps-integrated:

- sql/056_deal_signed_contract_evidence.sql originally introduced signed date and evidence attachment columns with mandatory-evidence constraint.
- sql/060_deal_signed_contract_optional_evidence.sql replaces that check: contract_signed requires signed_at, while evidence_attachment_id is nullable.
- src/crm-http.mjs accepts a no-file signed confirmation and validates an optional UUID evidence reference.
- src/deal-lifecycle-repository.mjs enforces manager-only named authorization; if evidence is supplied, it must belong to the same deal and be available, clean, SHA-256 verified and scanned. It does not require review_status='approved'.
- tests/crm-http.test.mjs covers optional evidence; tests/deal-postgres-assertions.mjs covers both pending optional review and no-file signing.
- Local Admin deal page shows an optional contract copy selector and mandatory signing date, and explains that confirmation follows developer confirmation rather than legal review.

A small additional hardening change rejects a signing date more than five minutes in the future (future_signed_at) to allow limited clock skew while preventing a scheduled/future date from being recorded as an already-signed fact. A unit test was added. Neither the unit test nor PostgreSQL/browser acceptance has been executed in this session; GitHub Actions for the latest head must be checked separately.

The detailed document handoff remains an operational checklist/status requirement, not a legal document aggregate. Existing deal lifecycle states cover broad transaction progress. Do not add a separate checklist table until a real agency workflow demonstrates that existing lifecycle events, interaction history and task primitives are insufficient.
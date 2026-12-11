# KEY OS — signed-contract confirmation design

**Date:** 2026-12-11  
**Status:** design based on source inspection; implementation not started  
**Branch:** feature/key-os-workflow-steps-integrated

## 1. Decision

Do not create a new deal lifecycle table, contract aggregate, document store or workflow. KEY OS already has:
- immutable canonical booking identity in key_deals;
- append-only key_deal_lifecycle_events with booking_confirmed → documents_preparation → mortgage_approval / contract_preparation → contract_signed → registration → completed;
- a deal lifecycle repository and GET/POST /api/crm/deals/:id/lifecycle route;
- private CRM attachments with parent_type='deal', role-aware access and scan state.

The gap is narrow: the existing generic lifecycle transition to contract_signed accepts only toStatus, note and idempotencyKey. It does not require or validate a signed-contract attachment or an explicit signed date. The lifecycle event is append-only, so this is the correct existing place to record the confirmation fact.

**Implement by extending the existing lifecycle command and event row. Do not create another entity.**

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
- to_status='contract_signed' requires both evidence_attachment_id and signed_at;
- all other to_status values must have both fields NULL in this first slice;
- event remains append-only;
- do not store document bytes, document contents, client PII or passport/bank details in the event/audit JSON.

If the current migration order places 026 before 034, add this as a new forward migration after 034 rather than modifying historical migration 026. Confirm actual migration runner ordering before implementation.

### 4.2 Extend the existing command

Extend transition(principal, dealId, input) to accept:
- idempotencyKey;
- toStatus;
- note (existing);
- evidenceAttachmentId (required only for contract_signed);
- signedAt (required only for contract_signed).

When toStatus is contract_signed, within the same DB transaction:
1. Lock the deal and current lifecycle event as today.
2. Verify transition graph allows contract_preparation → contract_signed.
3. Load attachment row FOR SHARE/UPDATE and verify:
   - attachment exists;
   - parent_type='deal';
   - parent_id equals the target deal ID;
   - state='available';
   - scan_result='clean';
   - attachment is not deleted.
4. Verify caller has explicit deal.contract.confirm_signed authorization. Default deny. Recommended first release: manager-only permission until the owner approves whether a transaction coordinator or responsible agent can confirm.
5. Validate signedAt and ensure it is not an implausible future date; retain the exact signed date separately from event created_at (confirmation timestamp).
6. Insert lifecycle event with evidence_attachment_id and signed_at, append a minimal audit event, commit atomically.

For all other transitions, reject unexpected evidenceAttachmentId or signedAt instead of silently ignoring them.

### 4.3 Idempotency

The current idempotency replay comparison must include evidenceAttachmentId and signedAt. Reusing the same key with a different document/date must return 409. A duplicate exact request returns the original event and must not append another audit event.

### 4.4 Attachment retention

Because signed-contract evidence is a legal record:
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
- evidenceAttachmentId: UUID;
- signedAt: ISO-8601 timestamp;
- optional note.

For all other statuses, evidenceAttachmentId and signedAt are forbidden. Do not accept client-supplied actor ID; actor comes from trusted principal.

Return the existing event shape, adding evidenceAttachmentId and signedAt. Never return storage keys or permanent public URLs. Download remains through the existing authorized attachment route.

## 8. Analytics and UI

- Existing deal timeline displays the contract-signed event and links to the existing attachment detail/download path subject to access.
- Add an explicit “Подтвердить подписание” action only when deal is at contract_preparation and the actor has permission.
- Require choosing an already uploaded, available deal attachment and entering signed date.
- Confirmation UI must clearly say this is an attestation that required parties signed, not merely file upload.
- After success, show deal outcome “Выиграна” from derived won semantics; the lifecycle continues through registration and completed.
- Existing Sales Analytics should report won at contract_signed or later, not only at completed.
- No separate contract management workspace, document subsystem or pipeline.

## 9. Required tests

Repository:
- cannot transition to contract_signed without attachment and signedAt;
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
- contract_signed payload requires evidenceAttachmentId and signedAt;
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

## 12. Owner policy — resolved

Owner confirmed the operating sequence:
1. Agent uploads the contract/document to the deal.
2. Neural-network document review runs automatically.
3. Manager reviews the AI report and document, then makes the final confirmation decision.

Only a manager with the explicit `deal.contract.confirm_signed` permission may confirm the signed contract in the first release. Agents may upload and view review results within their deal scope, but cannot approve, override, or mark the deal won. AI output is advisory and never creates `contract_signed` or `won`.


## 13. AI document review — owner-approved workflow

### 13.1 Exact sequence

1. **Agent upload:** the agent uploads the contract to the existing deal attachment area. Do not add a second document store or contract upload form.
2. **Technical file security:** the existing attachment pipeline verifies size/hash and malware scan. The existing `available` state means technically clean and downloadable; it does not mean the contract is legally valid or signed.
3. **AI review:** after the attachment is technically `available`, enqueue an idempotent document-review job in the existing `key_background_jobs` queue. The AI processor reads the private object through the storage adapter and returns a structured review.
4. **Manager review:** show the original document next to the AI report in the existing deal workspace. Manager checks the document and report, then explicitly confirms or rejects/returns for correction.
5. **Legal business event:** only the manager's authorized command appends `contract_signed` to the existing `key_deal_lifecycle_events`, referencing the attachment and completed AI review. Only then does derived outcome become `won`.

The AI review is not a new deal lifecycle status. It is an attachment review state, independent of booking and sales outcome.

### 13.2 What the AI should check

The first version is a document completeness and consistency assistant, not a legal opinion:
- identify likely document type (e.g. developer contract / DDU / sale / assignment / other / unknown);
- determine whether the document is readable and whether all pages appear present;
- locate expected contract sections and signature blocks;
- detect visible signature/date fields and whether they appear completed, blank or ambiguous;
- extract only the minimum fields needed for comparison with the deal (contract date, project/property identifier, contract type and party-role presence);
- flag obvious mismatches against deal/project/property data, missing pages/sections, unreadable pages, inconsistent dates and ambiguous signatures;
- provide page-level evidence references so the manager can open the exact page/region;
- state uncertainty explicitly. Never claim that a signature is authentic, that a person legally signed, or that the contract is enforceable.

Do not extract/store passport numbers, bank account details, children's data or other unnecessary sensitive fields. Do not use face/signature biometrics or identity verification in this first slice.

### 13.3 AI outcomes

Use review outcomes separate from attachment malware/storage state:
- `ready_for_manager`: review completed; no blocking technical/document completeness issue detected. This is not an approval.
- `needs_attention`: missing/ambiguous sections, signature markers, date or deal-field mismatch; manager can inspect and request correction. Do not auto-reject the deal.
- `unreadable_or_unsupported`: cannot reliably inspect; agent must upload a clearer/appropriate file or manager may follow a separately approved manual exception process.
- `failed`: provider/runtime failure; retry through existing queue. Never silently treat failure as passed.

Manager remains the final authority. A manager may confirm only after a completed AI review is linked to the exact attachment revision/hash. Warnings must be visible and explicitly acknowledged. For `unreadable_or_unsupported` or `failed`, normal confirmation is blocked; any manual override must be a separately permissioned, audited exception and is deferred from v1.

### 13.4 Persistence and runtime reuse

Source inspection found no existing AI/OCR document-review service or persisted AI review result. Migration 034 has attachment security fields (`scan_result`, `scanned_at`) and append-only attachment audit, but those are for malware/storage scanning, not semantic document review. The generic queue exists, but `background-worker.mjs` currently registers only `system.noop.v1` and `calendar.meeting_reminder.v1`; there is no document-review handler.

Recommended narrow implementation:
- add one attachment-linked AI review record to persist status, attachment content hash/revision, provider/model and prompt/schema version, structured result, timestamps and safe error code;
- keep review records scoped to the existing attachment; do not create a contract aggregate, separate file store, generic AI platform or separate queue;
- enqueue `crm.attachment.document_review.v1` through the existing background-job repository with idempotency based on attachment ID + content hash + review schema version;
- add one specialized handler to the existing worker, using injected storage and AI provider adapters; no provider credentials in payloads or logs;
- use lease/retry/idempotency behavior already supplied by the existing queue;
- make provider adapter replaceable and keep the first model/provider decision separate from domain contracts.

A new narrow review record is justified because no current table stores AI findings, page references, model provenance or review history. Do not repurpose `scan_result` or generic audit JSON as the semantic review source of truth.

### 13.5 Privacy, security and audit requirements

Contracts can contain sensitive personal and financial data. Before enabling a model provider:
- approve a provider with appropriate contractual data-processing terms, no model training on submitted content, retention/deletion controls and acceptable processing region;
- verify whether the document may leave the agency's controlled environment; if not, use an approved private/self-hosted model;
- minimize transmitted pages and extracted fields; do not send unrelated lead/contact history;
- encrypt objects and review results at rest and in transit; restrict access to agent (within assigned deal) and manager;
- never place document text, PII, provider prompts, storage keys or signed URLs in logs, job payloads or generic audit metadata;
- log model/provider/version, content hash, result status, manager decision, actor and timestamps without copying sensitive document contents;
- treat prompt injection inside documents as untrusted content; model output is schema-validated and cannot invoke tools or mutate CRM state.

No model/provider is selected yet. This is a release gate, not permission to send real client contracts to an arbitrary public AI API.

### 13.6 Manager decision and lifecycle command

Extend the existing contract confirmation command to require:
- evidence attachment ID;
- completed AI review ID bound to that attachment and current content hash;
- signed date;
- manager principal with `deal.contract.confirm_signed`;
- idempotency key.

The command rechecks all references and states inside one transaction. It appends the existing lifecycle event and audit fact atomically. It must not trust a browser-supplied AI result or a client-supplied manager identity. The manager decision is the only operation that moves the deal to `contract_signed`.

Manager rejection/request-correction should be recorded against the AI review/attachment history with reason, but must not create a new deal stage. Re-upload creates a new attachment revision/hash and a new AI review; old evidence and review history remain immutable.

### 13.7 Required acceptance tests

- AI job is enqueued only after malware/security scan has made attachment available.
- Duplicate upload-completion events do not create duplicate review jobs for the same content hash/schema version.
- Worker retries provider failures; exhausted failures remain failed and cannot be treated as ready.
- AI result schema is validated; malformed or prompt-injected output cannot trigger CRM mutations.
- Review references exact attachment ID and content hash; changed file requires a new review.
- Agent cannot approve or mark won; manager without permission is denied.
- Manager cannot confirm without completed review for the same attachment/hash.
- AI `needs_attention` warnings are visible and require explicit manager acknowledgement.
- AI never creates `contract_signed` or changes deal outcome.
- Manager confirmation appends one lifecycle event; exact idempotent replay does not duplicate it.
- Audit and UI do not expose PII, storage keys, prompts or permanent URLs.
- Provider timeout, unavailable provider, unreadable PDF and unsupported file type are safe and observable.

### 13.8 Revised implementation sequence

1. Complete provider/privacy decision and define the minimal JSON result schema.
2. Add attachment-linked review persistence and enqueue after existing clean-scan completion.
3. Add the worker handler and provider adapter contract using the existing queue.
4. Add manager review UI to the existing deal record page.
5. Extend lifecycle confirmation to require matching AI review + evidence + signed date + manager permission.
6. Protect referenced evidence from deletion and preserve immutable review/decision history.
7. Update Sales Analytics to derive won from `contract_signed` onward.
8. Run unit, PostgreSQL, worker retry/lease, security, provider contract and browser acceptance before release.

This supersedes the earlier "AI out of scope" statement in section 10 and the manager-only confirmation proposal: manager-only remains the decision authority, while AI review is now a required preceding step.

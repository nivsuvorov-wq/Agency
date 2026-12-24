# KEY OS — Deal Document Register Design Proposal

Date: 2026-12-12  
Status: DESIGN PROPOSAL — NOT IMPLEMENTED  
Product: KEY OS only  
Engineering donor: Twenty  
Real-estate domain donor: Topnlab (proprietary source not inspected)  
Integration reference: Victory (public API-client material only; exact repository/source was not established in this audit)

## 1. Purpose and boundaries

Add a deal-specific register that answers: which document items are expected; which are requested, received, handed to the developer, or acknowledged; who in the agency owns the next action; which existing KEY OS files are linked as evidence; and what changed, when, and who recorded it.

This is an operational CRM register, not a document-management platform, legal review, e-signature service, developer booking system, bank portal, or registrar integration.

The existing CRM attachment pipeline remains the sole file-storage and security subsystem. Do not copy file bytes into a new store or duplicate upload, malware scanning, review, download, or access-control logic.

## 2. Donor parity findings

### Twenty

Static inspection of Twenty's attachment implementation confirms reusable patterns:
- Attachments are records related to CRM objects through relation fields, including polymorphic target relations.
- File metadata and file references are distinct from the target business record.
- Attachment list/upload/preview/download are handled as a reusable UI component and respect upload/download permissions.
- A record can reference file objects without embedding a separate business checklist into the file itself.

Twenty does not provide the real-estate-specific deal checklist, required/optional rules, handoff tracking, external recipient acknowledgement, or legal document pack needed here. Reuse relation and attachment UX patterns, not Twenty's data model wholesale.

### Topnlab / Victory

The proprietary Topnlab CRM source was not available for inspection. Public API-client material previously reviewed is not equivalent to the private CRM implementation and cannot establish how its internal document workflow works. No parity claim is made for document checklists. Before coding, inspect any accessible API endpoints or sample payloads specifically for deal attachments, document types, handoff and status history; do not infer internal behavior from API names.

## 3. Proposed domain model

Keep two concepts separate:
1. Attachment — an actual file already managed by KEY OS attachment subsystem.
2. Deal document item — a business requirement/record that may reference one or more attachments and has its own operational state.

Proposed entities (names illustrative; final names after repository convention audit):

### deal_document_items
- id, deal_id
- document_type_key (nullable for ad-hoc/custom item)
- title (snapshot shown in this deal; template label changes must not rewrite history)
- required (boolean; default must be explicitly chosen by user/template, never inferred)
- status: needed, requested, received, handed_off, acknowledged, waived
- responsible_employee_id (nullable; agency employee only)
- due_at (nullable)
- received_at / handed_off_at / acknowledged_at / waived_at (set by state event, not user-editable timestamps)
- external_recipient_type and external_recipient_label (optional descriptive values; not an integration or identity assertion)
- external_reference (optional text for receipt/reference number)
- created_by, created_at, updated_at, version

### deal_document_item_attachments
- deal_document_item_id
- attachment_id
- linked_by, linked_at
- unique pair; attachment remains owned by existing attachment subsystem and linked to the deal's parent scope.

A single file may evidence more than one item (e.g. a combined PDF), and one item may have multiple file versions. The register must not duplicate file metadata or file content.

### deal_document_item_events
Append-only audit events:
- item_id, event_type, from_status, to_status
- actor_id, occurred_at
- note / reason
- optional external reference
- request_id / idempotency key

The current item row is a projection; event history is the authoritative explanation of changes. File scan/review state remains sourced from attachment subsystem and displayed separately from document-item state.

## 4. Status semantics

- needed: item exists in the deal register; no request to a third party has yet been recorded.
- requested: an agency employee recorded that the document was requested from the buyer/other source.
- received: an agency employee recorded receipt. This does not claim legal sufficiency. A physical original may be received without a digital file; if so, the UI must make that explicit and allow a note/source.
- handed_off: agency employee recorded that the item was sent/transferred to the named external recipient.
- acknowledged: receipt by the external recipient was confirmed and the confirmation details were recorded. This is an agency-entered attestation, not an API-verified fact.
- waived: item is not required for this deal, with a reason and manager authorization. This is not deletion.

No automatic transition based on file upload, scan result, internal manager review, deal lifecycle stage, booking status, or external availability. A clean file scan does not mean a document is complete; received does not mean a developer accepted it.

The status graph, permission matrix and whether waived is manager-only must be finalized against actual agency policy before implementation. Every change must be auditable and version-checked.

## 5. Initial UX proposal

Inside each deal card, add a Документы сделки register above/beside the existing generic attachment list:
- Group by current operational status; show required/optional marker and responsible employee.
- Show a progress summary as counts only (e.g. required items received / total required), not as a legal-completeness certification.
- Each item opens its history and linked files.
- Link existing deal attachments to an item; upload still uses the existing secure attachment flow.
- Add an ad-hoc item without requiring a global template.
- Show file technical scan state and internal review state separately from document status.
- Show handoff recipient, handoff date and acknowledgement reference when entered.
- Keep the existing lifecycle timeline separate. A document item update must not automatically advance deal lifecycle.

## 6. Template strategy

Do not ship an invented universal list of passport, consent, mortgage, developer, contract, payment or registration documents.

First iteration should support manually adding an item to an individual deal. Optionally apply a manager-maintained template only after agency confirms the real document sets and conditional rules.

Template system, developer-specific packs and mortgage-specific rules are phase 2. If templates are introduced, instantiation copies title, type key, required flag and conditional context into the deal item; later template edits must not rewrite existing deal history.

## 7. Permissions and safety

Proposed baseline:
- Agent: read/update items within the same deal scope where the agent is authorized; may record request/receipt/handoff actions.
- Manager: configure templates, reassign responsibility, waive required items and correct mistakes with reason.
- Admin/operations: no implied access. Reuse current KEY OS action grants and fail-closed repository scope; do not infer privileges from role names.
- Attachment download continues through existing attachment permission and parent-scope checks.
- Never expose public file URLs. No new storage bucket or bypass of scan/quarantine.
- Preserve immutable event history; corrections are new events, not silent edits.

This is a proposal, not an approved role matrix.

## 8. Lifecycle relationship

Do not block documents_received, documents_handed_to_developer, contract_signed, registration or completed on the register in the first iteration. The existing lifecycle remains an agency milestone log. Document items provide more granular evidence and visibility, but no universal required pack or legal acceptance policy has been approved.

Later, after owner approval, selected lifecycle actions may display warnings or require a specific explicitly configured acknowledgement. No such gate is part of this proposal.

## 9. Implementation sequence after policy confirmation

1. Inspect KEY OS schema, attachment parent scoping, idempotency/audit conventions and Twenty's current attachment relation patterns in more depth.
2. Inspect any accessible Topnlab API contract and Victory adapter for document-related endpoints/payloads. Keep proprietary-source claims out.
3. Confirm agency document categories, conditional rules, external recipients, and what counts as acknowledgement.
4. Confirm status graph, agent/manager permissions, and whether physical-only documents are tracked.
5. Add schema/repository/API/read projection with transactions, optimistic version and append-only events.
6. Add deal-card register UI reusing current attachment upload/download.
7. Author fixtures and migration assertions; mark AUTHORED / NOT_RUN. Do not run tests, CI, PostgreSQL or browser acceptance unless the owner explicitly changes the standing restriction and provides the required environment.

## 10. Open owner decisions — no defaults silently assumed

- What actual document categories does the agency want to track?
- Is there one standard pack, or do packs vary by developer, mortgage route, buyer or transaction?
- Can an item be received physically with no file attached?
- Which external parties need acknowledgement tracking: developer only, or also bank/registrar?
- Is an employee's entry sufficient to mark acknowledgement, and what evidence/reference is required?
- Can agents waive optional items, or is waiver always manager-only?
- Should any later milestone be warning-only or hard-gated by specific items?

Until these are answered, no production document checklist, status gate, template catalog or migration should be implemented.

## 11. Addendum — Victory document checklist donor inspected

Further source inspection of public repository nick4man/victory at commit 12c3c0f41c24bcf49fe1a04ad94c0f983ed4760e found a real document-requirement implementation, not merely a Topnlab API client:

- app/models/document_requirement.rb models a checklist item anchored to LeadEvent or Property, with 16 real-estate document kinds, a six-state lifecycle (not_requested, requested, received, verified, approved, rejected), actor/timestamp fields, per-kind SLA, soft deletion and a prerequisite graph.
- DocumentChecklist::TemplateRegistry defines 16 templates by property type/deal type plus mortgage/evaluation inquiry flows. Required and conditional optional items are instantiated by Builder. Builder is idempotent through partial unique indexes/savepoints.
- DocumentChecklist::Manager applies transitions in a transaction, tracks actors and presents grouped progress. SlaAssessor/DocumentReminderJob implement staged reminders.
- ClientDocument is a separate client-upload intake model with OCR and masked PII. AutoMatchToRequirement links a classified upload to an open requirement using kind mapping and OCR confidence, with manual-review fallback.
- Victory's checklist is tied to LeadEvent/Property rather than KEY OS Deal, and it has no equivalent in the inspected code to KEY OS's existing deal attachment security pipeline. It is a useful domain donor, not a drop-in module.

### Reuse/adapt decisions

Reuse the proven concepts: separate requirement record from uploaded file; per-deal checklist items; template instantiation; conditional optional items; explicit lifecycle and actor/time; idempotent creation; dependency graph only when policy is known; SLA reminders only after business targets are agreed; manual fallback for uncertain auto-matches.

Do NOT copy as-is: Victory's Russian document taxonomy or its flat/room/house/land/commerce templates (they are not owner-approved for KEY OS); its six states with approved/rejected as legal-looking final states; TelegramUser authorization; ClientDocument/Telegram/Yandex Vision/Nextcloud intake; raw OCR PII fields; automatic marking received at OCR confidence >=0.7; or its LeadEvent/Property anchoring. KEY OS must anchor requirements to its canonical deal and link existing KEY OS attachments. OCR auto-match is not first-release scope.

### Revised architecture conclusion

The missing layer is narrower than initially thought: adapt Victory's DocumentRequirement + Builder + TemplateRegistry + Manager patterns into KEY OS's deal model, but retain KEY OS's secure attachment subsystem and its manager/agent authorization. First release can be manual checklist creation plus optional agency-approved templates; no OCR, automatic state changes, SLA reminders or legal approval status until separately approved. The owner decisions in section 10 remain open; no implementation or migration is authorized by this design note.

### Inspected donor source paths

- Victory: app/models/document_requirement.rb; app/services/document_checklist/builder.rb; app/services/document_checklist/template_registry.rb; app/services/document_checklist/manager.rb; app/services/document_checklist/sla_assessor.rb; app/services/document_checklist/auto_match_to_requirement.rb; db/migrate/20260528006000_create_document_requirements.rb; app/models/client_document.rb.
- Twenty: packages/twenty-front/src/modules/activities/files/components/AttachmentList.tsx; packages/twenty-server/src/engine/workspace-manager/twenty-standard-application/utils/field-metadata/compute-attachment-standard-flat-field-metadata.util.ts.

## 12. KEY OS technical fit — repository/schema/API blueprint

This section is based on current KEY OS source at branch feature/key-os-phase2-won-milestone-ui. It is a design blueprint, not implementation authorization.

### Existing canonical anchors
- Deal identity is immutable in key_deals (migration 011); lifecycle is append-only in key_deal_lifecycle_events (026, extended by 061). The new register must reference key_deals.id, not lead_id, property_id, or a duplicate deal record.
- key_crm_attachments (034) is the existing file metadata/security record. It is polymorphically scoped by parent_type/parent_id; deal attachments use parent_type='deal' and parent_id=deal_id.
- Attachment repository already enforces parent scope, idempotent upload intent, scan/quarantine, manager review, download authorization and audit. Runtime defaults storage disabled unless configured.
- Deal lifecycle route is /api/crm/deals/:dealId/lifecycle. Attachments use /api/crm/attachments. Do not overload either endpoint with checklist CRUD.

### Proposed first-slice persistence

A. key_deal_document_items — one row per document requirement instantiated on one deal:
- id UUID PK; deal_id UUID NOT NULL FK key_deals(id) ON DELETE RESTRICT.
- type_key TEXT nullable (allows an ad-hoc item before a global taxonomy exists).
- title TEXT NOT NULL, length 1..160 (snapshot for this deal).
- is_required BOOLEAN NOT NULL (must be explicit at creation; no implicit application default).
- status TEXT NOT NULL CHECK in ('needed','requested','received','handed_off','acknowledged','waived').
- responsible_employee_id UUID nullable FK key_users(id) ON DELETE RESTRICT.
- due_at TIMESTAMPTZ nullable.
- received_at, handed_off_at, acknowledged_at, waived_at TIMESTAMPTZ nullable; set by repository transitions, never accepted as arbitrary client timestamps.
- external_recipient_label TEXT nullable (plain label, not a foreign identity or integration).
- external_reference TEXT nullable (bounded string).
- version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0).
- created_by UUID NOT NULL FK key_users; created_at, updated_at TIMESTAMPTZ NOT NULL.
- idempotency key scoped to actor, unique constraint.
- indexes: (deal_id,status,created_at,id), (responsible_employee_id,status,due_at) where active.

Do not put file bytes, storage_key, scan state, legal approval, or a second copy of attachment metadata in this table.

B. key_deal_document_item_attachments — many-to-many link:
- item_id FK key_deal_document_items(id) ON DELETE RESTRICT.
- attachment_id FK key_crm_attachments(id) ON DELETE RESTRICT.
- linked_by FK key_users(id), linked_at TIMESTAMPTZ; primary key (item_id,attachment_id).
- Repository must verify in the same transaction that attachment parent_type='deal', parent_id equals item.deal_id, state='available', scan_result='clean', sha256_hex present and scanned_at present. The parent-equality rule cannot be expressed by the current polymorphic attachment FK alone; enforce it in the authoritative repository.
- An attachment can evidence multiple items; an item can link multiple files. No cross-deal linking.

C. key_deal_document_item_events — append-only history:
- id UUID PK; item_id FK item; sequence_no positive; actor_id FK user.
- event_type; from_status/to_status nullable as appropriate.
- note/reason bounded; external_recipient_label/reference snapshots where relevant.
- idempotency_key scoped by actor; created_at.
- UNIQUE(item_id,sequence_no), UNIQUE(actor_id,idempotency_key).
- Database trigger rejects UPDATE/DELETE/TRUNCATE, matching lifecycle event convention.
- Current item row is a query projection; events explain who changed state and why. Update projection + append event + key_audit_events in one transaction.

### State and command semantics (proposal)
- Create item → needed.
- needed → requested or received (physical/previously obtained path subject to owner policy).
- requested → received.
- received → handed_off.
- handed_off → acknowledged.
- Reopen/correct only through an explicit correction command with reason and version check; never silently edit history.
- waived is a terminal exception requiring reason and manager authorization (proposal; owner must confirm).
- No auto-state changes from attachment upload, scan, manager review, lifecycle stage, deal completion or external inventory.
- received means an agency employee recorded possession/receipt; it does not mean legal sufficiency. acknowledged means the agency recorded an external party's receipt confirmation, not that an API independently verified it.
- Do not require a file link for every received item until owner decides whether physical-only documents count. A received item may have no digital file, but UI must show that evidence is not attached.

### Proposed API surface
Keep commands in Event Core and use the established /api/crm/deals/:dealId/... namespace:
- GET /api/crm/deals/:dealId/document-items — scoped list, current projection plus linked attachment metadata.
- POST /api/crm/deals/:dealId/document-items — create ad-hoc item; payload: title, typeKey?, isRequired, responsibleEmployeeId?, dueAt?, idempotencyKey. Actor always from trusted principal.
- GET /api/crm/deals/:dealId/document-items/:itemId — detail + events + linked files.
- PATCH /api/crm/deals/:dealId/document-items/:itemId — descriptive fields only, expectedVersion; no status writes through generic patch.
- POST /api/crm/deals/:dealId/document-items/:itemId/transitions — status command with expectedVersion, toStatus, note/reason, optional external recipient/reference, idempotencyKey.
- POST /api/crm/deals/:dealId/document-items/:itemId/attachments — link an existing attachment ID; upload remains POST /api/crm/attachments/upload-intents with parentType='deal' and parentId.
- Unlink is a separately audited command, not hard deletion of file or item; do not erase the only evidence for an acknowledged/handoff item without correction reason.

Repository must assert deal scope for every operation, enforce same-deal attachment scope, active employee identity, optimistic version and actor-scoped idempotency. HTTP validates exact payload keys and CSRF/mutation proof. Add explicit action grants; do not infer manager powers from role name. Current role map has deal.contract.confirm_signed but no document-register action grants, so new grants are required before routes can be exposed.

### UI placement and data flow
Place a Документы сделки section inside the existing deal detail/card, separate from lifecycle timeline and generic attachment list. Show requirement rows, responsible employee, due date, status, linked-file count and last event. Reuse existing attachment upload and download APIs. Add file-to-item linking from already-uploaded deal attachments. Do not put finance data in the deal card; owner has explicitly declined per-deal Finance display.

Progress summary is operational only: required items received / total required; waived items excluded from denominator but visible. Never label this юридически проверено, комплект полный or застройщик согласовал.

### Rollout order
1. Confirm owner policies in section 10 (actual document types, conditional packs, physical-only receipt, external acknowledgement and waiver authority).
2. Inspect existing Local Admin deal detail loading/state and employee directory selectors; produce a route × role × UI matrix.
3. Add migration and repository first, with same-deal attachment integrity and immutable events.
4. Add HTTP routes/action grants and read projection.
5. Add UI and reuse attachment pipeline.
6. Author unit/contract fixtures; label AUTHORED / NOT_RUN. No CI, tests, PostgreSQL, browser or deployment acceptance under current instruction.

### Explicitly excluded from first slice
- Global template editor / developer-specific packs until taxonomy and conditions are approved.
- OCR, auto-classification and automatic matching.
- SLA escalation/reminders until response targets and owner are defined.
- External Topnlab/developer/bank/registrar integrations.
- Legal validation or e-signature.
- Hard gates on lifecycle transitions.
- Automatic document state changes.

## 13. Existing Local Admin UI fit — verified

Current Local Admin implementation confirms the deal detail already loads lifecycle history and deal attachments separately in state, but renders the attachment panel inside the lifecycle widget. The panel is currently titled «Документы сделки» although it only lists generic attachments and their technical/internal review states. The deal process page-layout currently has a lifecycle widget and no document-requirement widget.

To avoid two sections with the same label and to keep concepts clear:
- Rename the current generic attachment panel heading to «Файлы сделки»; keep upload, scan/review labels and download behavior unchanged.
- Add a separate deal-document register widget/section «Чек-лист документов» (or final owner-approved label) within the deal process area. It renders document requirement items and links to files, not a second file list or uploader.
- Reuse the current record detail selection and deal ID. Load the register via its own data source, not by adding checklist rows to lifecycleEvents or recordAttachments.
- Add a widget key and catalog/config support only after inspecting page-widget allowlists and layout defaults; preserve existing page-layout customization and role visibility. Do not hard-code the register into lifecycle history data.
- The existing deal attachment UI may remain adjacent, but must not be presented as a completed checklist.

Source trace: Local Admin app.js (loadCrmObjectRecord, loadCrmRecordAttachments, renderCrmDealAttachmentsPanel, lifecyclePanel, KEY_OS_WIDGET_DATA_SOURCES) and CRM page-layout default for deals. Static source trace only; browser acceptance NOT_RUN.
## 14. Owner decision — universal manual register first

Owner approved the first-release direction: there is no predefined mandatory document catalogue and no prebuilt document templates. Employees create document requirements manually inside the specific deal. Templates by developer, mortgage type or deal type are deferred until actual agency workflows and recurring document sets are observed and approved.

Implementation consequences:
- `type_key` remains optional; the item title is the authoritative human-readable requirement for the deal.
- Do not seed global document kinds, developer packs, mortgage packs or universal required-document lists.
- Do not create a template editor in the first slice.
- A deal can have zero document items; the register does not invent requirements or block lifecycle progression.
- Required/optional is selected per manually created item, not inferred from a template.
- The owner subsequently approved this exact linear status sequence for the first implementation: `needed` → `requested` → `received` → `handed_off` → `acknowledged`. The user-facing labels are «Нужно получить» → «Запрошен» → «Получен» → «Передан застройщику» → «Застройщик подтвердил получение».
- The implementation uses one-way transitions with optimistic version checks. It does not introduce legal-looking `approved` / `rejected` states, automatic state changes, lifecycle gates or inventory effects.
- «Застройщик подтвердил получение» is an agency employee's manual record of an external statement; KEY OS does not independently verify it. No evidence is mandatory in this first implementation. Whether a source reference/evidence should be required remains an open decision.
- Whether `received` may be recorded for a physical-only document without a digital attachment remains an open policy decision. Current code does not require a linked digital file to move to `received`; do not treat that behavior as an owner-approved physical-document policy.
- Waiver authority remains unapproved and no waive action/status is implemented.

## 15. First implementation — schema, repository, API and Local Admin

Implemented on branch `feature/key-os-phase2-won-milestone-ui`:

- Migration `066_deal_document_register.sql` creates `key_deal_document_items`, the many-to-many link to existing `key_crm_attachments`, and append-only `key_deal_document_item_events`. No global catalogue or template rows are seeded.
- `deal-document-register-repository.mjs` owns create/list/detail, the approved one-way status sequence, actor-scoped idempotency, optimistic version checks, audit writes, deal ownership scope and same-deal clean-file linking.
- Event Core mounts `GET/POST /api/crm/deals/:dealId/document-items`, `GET /api/crm/deals/:dealId/document-items/:itemId`, transition and attachment-link commands. Explicit first-slice action grants are agent/manager; repository scope limits agents to currently assigned leads.
- A file can be linked only when it belongs to the same deal and is available with clean scan metadata, hash and scan timestamp. Upload, scanning, storage and download remain in the existing attachment subsystem.
- Local Admin now labels the generic upload/review panel «Файлы сделки» and renders a separate «Чек-лист документов» with manual title, required/optional flag, optional due date, status actions and links to clean files. The UI warns that external developer acknowledgement is not independently verified.
- No templates, taxonomy, OCR, auto-match, SLA/reminders, waiver, legal review, lifecycle gate, deal completion gate or inventory integration were added.
- Validation fixtures were authored but **NOT RUN**. No test suite, CI, PostgreSQL, browser or deployment acceptance was run. Migration application and runtime acceptance remain NOT VERIFIED.



## 16. Migration integration blocker — verified 2026-12-12

Static inspection compared the Event Core server startup, its SQL directory and the only checked-in internal migration runner:

- Event Core startup (apps/event-core/server/src/server.mjs) constructs the PostgreSQL pool and runtime but does not apply schema migrations.
- The Event Core server package has no migration script in apps/event-core/server/package.json.
- The internal Local Admin runner (apps/local-admin/scripts/migrate-postgres.mjs) reads only apps/local-admin/docs/db/migrations; it does not enumerate or apply apps/event-core/server/sql/.
- Therefore migration 066_deal_document_register.sql is not wired into that runner. It is an authored SQL asset, not an applied schema change.
- The Event Core SQL directory has duplicate numbered prefixes and no canonical ordered migration manifest, as already recorded in the PostgreSQL dependency map.

Decision: do not alter the Local Admin runner to consume Event Core SQL and do not execute migration 066. Before any DB change, establish a separate, reviewed Event Core migration manifest/runner and reconcile its existing schema history. PostgreSQL execution and migration acceptance remain NOT RUN. The document register is source-wired but cannot be called database-operational until this blocker is resolved.


## Current-main status clarification — 2026-12-24

The `NOT IMPLEMENTED` header is a design-status label, not a claim that no source exists. Current main contains `deal-document-register-repository.mjs` and migration asset 066, but migration 066 is deferred outside active manifest 001–025; the repository is not composed in the first-slice runtime and its HTTP/BFF/UI route path is not mounted. Treat the register as SOURCE_PRESENT / NOT_MOUNTED / NOT_DATABASE_OPERATIONAL / NOT_ACCEPTED. Migration 061 lifecycle is likewise deferred. The document design and its owner-approved manual-entry direction do not authorize DDL, routes, UI, permissions or production document processing. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
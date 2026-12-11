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
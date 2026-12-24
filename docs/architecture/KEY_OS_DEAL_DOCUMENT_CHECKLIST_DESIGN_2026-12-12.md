# KEY OS — Deal Document Checklist Design
Date: 2026-12-12
Status: HISTORICAL DESIGN REFERENCE — a narrower manual V1 register is now source-present; the taxonomy, templates and expanded verification workflow below remain unimplemented and policy-dependent.

## 1. Purpose and boundaries

Add a typed, per-deal document checklist above the existing KEY OS CRM attachment subsystem. Do not create another file store, upload pipeline, scanner, download endpoint, or legal-document repository.

The checklist answers operational questions for the agency:
- What document is expected for this deal?
- Is it applicable, and has it been requested/received/checked?
- Which agency employee is responsible for obtaining or following up on it?
- Which existing deal attachment(s) are the evidence?
- Was it handed to the developer, and is there evidence that the developer acknowledged receipt?

KEY OS records agency workflow and facts entered by authorized employees. It does not decide legal sufficiency, reserve property inventory, prepare the developer's contract, or claim that a developer/bank/registrar approved a document.

## 2. Donor parity / reuse matrix

| Capability | Twenty | Victory | KEY OS today | Decision |
|---|---|---|---|---|
| Generic files attached to business records | Standard Attachment object linked to target records; upload uses shared file field | ClientDocument/Document and attachment-related flows | Shared CRM attachment subsystem with deal parent, scanning, review, download and audit | Reuse KEY OS subsystem; no second file store |
| Typed document requirement | No comparable per-deal checklist in inspected path | DocumentRequirement per lead event or property, typed kind and status | Not present | Add a deal-scoped requirement layer |
| Template-driven checklist | Not established in inspected Twenty files | TemplateRegistry/Builder, required and conditional kinds, dependency cascade | Not present | Borrow pattern, not Victory's taxonomy |
| Requirement lifecycle and timestamps | Attachment createdAt only in inspected activity attachment type | not_requested/requested/received/verified/approved/rejected with actor/timestamps | Deal lifecycle milestones only | Model document state separately from deal stage |
| Responsibility and SLA | No document-specific owner/SLA in inspected attachment path | requested_by, per-kind SLA, reminder machinery | Not present per document | Add one responsible employee and optional due date; defer automated reminders |
| Evidence linkage | Attachment record linked to target object | received_via_client_document links intake file | Generic attachments linked to deal, no document type binding | Link requirement to existing attachment(s) |
| External handoff acknowledgement | Not established | Handoff is not the core of DocumentRequirement model inspected | Deal stage can record handoff, but not per-document receipt | Separate handed-off from externally acknowledged |
| History | Generic record/activity history patterns | timestamps/actors plus model updates | Existing deal lifecycle event stream and attachment audit | Add append-only requirement events; preserve prior evidence references |

**Evidence limitation:** Twenty source inspected: Attachment type, AttachmentFileCategory, useAttachments and useUploadAttachmentFile. Victory source inspected: DocumentRequirement model/migration, Builder, design/release notes and Topnlab client integration. Victory is a separate application and its Topnlab client is an API integration. The proprietary Topnlab CRM source was not inspected; do not describe Victory as Topnlab's internal implementation.

## 3. Proposed KEY OS domain model

### 3.1 Deal document requirement

One row represents one document kind required or conditionally applicable to one KEY OS deal.

Proposed fields:
- id, deal_id, document_kind, display_name_snapshot
- applicability: required | optional | not_applicable
- status: not_requested | requested | received | verified | rejected
- responsible_employee_id (nullable only while unassigned)
- requested_at, received_at, verified_at, rejected_at
- due_at (nullable; no automatic SLA until business rules are approved)
- note
- created_at, updated_at, created_by, updated_by, version

Rules:
- Unique active requirement per (deal_id, document_kind); explicit soft-delete/re-add only if justified.
- A rejected document is not complete. A replacement returns the requirement to received after new evidence is attached; history preserves the rejection and prior evidence.
- verified means an agency employee completed the agency's internal check only. It is not legal approval by a developer, bank, notary or registrar.
- optional and not_applicable items do not count as missing required documents.
- Do not let a generic deal attachment automatically satisfy a requirement without an explicit user selection or a high-confidence, reviewed matching workflow.

### 3.2 Evidence links

Use a join relation between a requirement and existing deal attachments, rather than copying file bytes or creating a second upload system.

Proposed fields:
- id, requirement_id, attachment_id
- evidence_role: document_copy | handoff_receipt | external_response | other
- is_current (or current evidence determined by event history)
- linked_at, linked_by

The same attachment may be linked to a requirement and remains stored once in the existing attachment subsystem. Multiple files may support one requirement (e.g. multi-page scans); one attachment must not silently satisfy several requirements.

### 3.3 Append-only requirement events

Record each material change:
- requirement_created / applicability_changed
- requested / received / verified / rejected
- responsible_employee_changed / due_date_changed
- evidence_linked / evidence_replaced / evidence_unlinked
- handed_to_developer / developer_receipt_confirmed / developer_receipt_disputed

Each event stores actor, timestamp, from/to values, optional reason/note, request id and related attachment reference where applicable. Do not overload the existing deal lifecycle event stream with per-document events.

### 3.4 Developer handoff

Handoff is separate from document receipt by the developer:
- handed_off_at + handed_off_by records the agency's assertion that it sent/transferred the document;
- receipt_confirmed_at + confirmation source/reference records that an authorized employee has evidence the developer received it;
- no confirmation means "receipt not confirmed", not "developer rejected it".

Do not imply that a file's upload or internal review proves handoff. Do not integrate a developer reservation or inventory API as a side effect.

## 4. Checklist templates

Use a versioned template registry, inspired by Victory's TemplateRegistry/Builder:
- template selection can depend on deal type and explicitly recorded conditions (e.g. mortgage, minor owner, power of attorney);
- each deal receives a snapshot of applicable requirement kinds and template version at creation/initialization;
- template updates affect new deals by default, not existing deals retroactively;
- adding/removing a requirement on an existing deal is an explicit, audited action;
- unknown/unsupported conditions remain unresolved for an employee, not silently guessed.

Do not copy Victory's 16-kind Russian taxonomy wholesale. It is a useful reference implementation, not proof of KEY OS agency policy. The final taxonomy and conditional rules must come from the agency's real transaction process.

## 5. UI placement and permissions

- Put a "Документы сделки" checklist section in the deal card, adjacent to the existing generic attachment panel.
- Keep the existing generic attachments panel for unclassified files.
- Checklist rows show document name, applicability, status, responsible employee, due date, evidence links, and handoff/receipt state.
- Managers configure templates and can reassign/review; responsible agent updates request/receipt and attaches evidence. Exact permissions must follow existing KEY OS role policy and be audited before implementation.
- Summary counts: required missing, requested, received awaiting internal check, rejected, verified, handed off, receipt unconfirmed. Do not present optional/not-applicable items as blockers.
- No per-deal Finance panel is introduced.

## 6. Workflow gates — not approved yet

Do not block contract signing, registration or deal completion on checklist completeness until the owner explicitly approves the exact gate and exceptions. Initial release should surface missing items as operational warnings. Existing deal lifecycle stages remain agency milestones, not legal certification.

## 7. Implementation sequence

1. Confirm document kinds and applicability rules with agency process owner.
2. Confirm responsibility rules, what counts as "verified", and what evidence constitutes developer receipt.
3. Inspect current KEY OS attachment table/API contract and exact role grants; design FK/link semantics against real schema.
4. Add migration and repository transaction boundary for requirement + events + attachment links.
5. Add template registry with version snapshots and idempotent initialization.
6. Add deal-card checklist UI and manager template configuration.
7. Add fixtures only after contract is fixed; tests remain NOT_RUN under current project instruction.
8. Separate PostgreSQL, storage/scanner, browser and release acceptance; no CI unless owner explicitly changes instruction.

## 8. Open owner decisions

- Which deal types are in first release (e.g. new-build apartment purchase only)?
- Which document kinds are required, optional or conditional for each type?
- Who is responsible for requesting and checking each item?
- Does "verified" mean only internal presence/legibility/completeness, or should there be a separate manager check?
- What counts as evidence of developer receipt (email, signed register, CRM status, receipt number, other)?
- Should any specific deal stage be blocked, or are warnings sufficient for first release?

No implementation or owner policy has been inferred from donor code.


## 9. V1 implementation delta — 2026-12-12

A donor/candidate branch introduced a narrower manual per-deal register in migration 066 and `deal-document-register-repository.mjs`. Current main retains the repository source, but migration 066 is deferred outside active manifest 001–025 and the module is not composed into the first-slice runtime or mounted in CRM HTTP/BFF/UI. It is therefore SOURCE_PRESENT / NOT_MOUNTED / NOT_DATABASE_OPERATIONAL, not an active user workflow. The candidate design records manually created items with `needed → requested → received → handed_off → acknowledged` states, an optional responsible employee/due date, append-only item events, and links to existing clean deal attachments. It does not implement the template registry, conditional applicability, `verified/rejected` states, automated SLA, formal receipt artifact model or any lifecycle gate described as future design options above.

The V1 register does not replace the deal-wide append-only lifecycle (migration 061), and it does not duplicate attachment storage or developer legal processing. Missing document items remain visible operational work, not a blocker to signing, registration or completion. Source presence is not runtime acceptance; tests, PostgreSQL and browser acceptance remain NOT_RUN.


## Current-main status clarification — 2026-12-24

The historical wording “active KEY OS branch” above must not be read as current-main runtime status. Current main has the document-register repository source only; migration 066 remains deferred and no first-slice route/BFF/UI composition exists. Migration 061 deal lifecycle is also deferred. No document checklist can currently be treated as database-operational or accepted. Tests, PostgreSQL and browser acceptance remain NOT_RUN. Repository is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
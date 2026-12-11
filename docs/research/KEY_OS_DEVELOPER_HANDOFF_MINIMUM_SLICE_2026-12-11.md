# KEY OS — developer document handoff minimum slice

**Date:** 2026-12-11  
**Status:** source audit and design recommendation; implementation not started  
**Scope:** one internal agency working with developers whose legal teams own legal document processing

## 1. Product boundary

KEY OS tracks the agency's commercial and operational handoff. It does not prepare, legally review, approve or register the developer's documents.

The agent records trusted progress received from the developer and controls the agency's handoff. The developer's legal team remains the source of truth for legal checks, contract preparation, signing and state registration.

No contract copy is required to mark a deal signed. If the agency has a legitimate reason to retain a file, the existing private attachment pipeline remains mandatory: content validation, malware scan, SHA-256 integrity, private storage and scoped access. Internal manager review is optional and is not a legal gate.

## 2. Source audit

The current branch already has:
- canonical `key_deals` booking identity and append-only `key_deal_lifecycle_events`;
- deal lifecycle states `booking_confirmed`, `documents_preparation`, `mortgage_approval`, `contract_preparation`, `contract_signed`, `registration`, `completed`, `cancelled`;
- a deal lifecycle API and a deal-page lifecycle panel;
- append-only `key_audit_events`, with `entity_type`, `entity_id`, actor, before/after JSON, request ID and timestamp;
- existing lead-linked tasks and lead activity timeline.

Important limitation: the current task repository is explicitly lead-scoped. Its task rows expose lead/contact/interaction/calendar-event links, and authorization joins the linked lead. It does not provide a deal-specific task relation. A lead can have more than one deal, so creating handoff tasks against the lead would make the target deal ambiguous.

## 3. Recommended minimum model

Do not add a second document store, legal-case aggregate, generic workflow or scheduler.

Use the existing append-only audit ledger for the first four repeatable handoff facts, with a narrow deal-scoped command/read projection:

1. `deal.developer_documents_requested`
2. `deal.developer_documents_received`
3. `deal.developer_documents_handed_off`
4. `deal.developer_processing_started`

Each event is bound to the exact deal and records:
- actor from the authenticated principal (never request payload);
- event timestamp from the server;
- fixed event type from an allowlist;
- optional short operational note;
- request/idempotency key.

The command must validate deal scope, role/action permission, allowed event type and bounded note length. Exact idempotent retries return the original event; key reuse with a different event payload is rejected. All writes are append-only and audited. Do not put document contents, passport/bank data, client PII or storage keys in audit JSON.

Read the events from `key_audit_events` filtered by `entity_type='deal'`, exact deal ID and the fixed event-type allowlist. Render them in the existing deal page as a compact checklist/history, not a separate document workspace.

## 4. Reuse existing lifecycle milestones

Do not duplicate `contract_signed`: the existing append-only deal lifecycle event is the signing-confirmation milestone. It requires `signed_at`; `evidence_attachment_id` is optional under migration 060. Manager-only confirmation is a commercial control based on trusted developer status.

Do not assume that lifecycle status `registration` means registration has completed. The existing graph distinguishes `registration` from `completed`. Before mapping the checklist item “registration confirmed”, confirm whether the developer's registration confirmation should:
- move the lifecycle to `completed`, or
- be recorded as a separate handoff event while the deal remains in `registration`.

Do not silently overload either status. This is the one product-semantic decision required before implementation.

## 5. UI behavior

Inside the existing deal page:
- show the four handoff steps and their latest recorded event;
- show who recorded each step and when;
- allow an agent assigned to the deal's lead, or a manager with the appropriate deal action, to record a step;
- allow a short optional note;
- show contract signing from the existing lifecycle timeline, not a duplicate checklist command;
- show registration only after its meaning is agreed;
- keep optional file retention controls separate from the handoff checklist.

Do not make any handoff step depend on uploading a document. “Received” means the agency actually received an item it has a legitimate reason to handle; it must not become a prompt to collect the developer's entire legal package.

## 6. Acceptance criteria

1. Events are scoped to one deal, not merely its lead.
2. Agents cannot write events for deals outside their assignment; managers follow explicit action authorization.
3. Event type is allowlisted; actor and timestamp are server-derived.
4. Events are append-only and visible in chronological order on the deal page.
5. Exact retry is idempotent; changed payload with reused key is rejected.
6. No document upload is required for requested, received, handed-off or processing events.
7. No passport, bank statement, contract contents or other unnecessary client data is stored in the event.
8. `contract_signed` remains the existing manager-confirmed lifecycle milestone; no mandatory attachment or manager document review is reintroduced.
9. Registration semantics are explicitly decided before exposing a “registration confirmed” control.
10. No new task aggregate, document store, legal workspace, generic workflow or scheduler is introduced.

## 7. Verification boundary

This is a source-based design recommendation, not an implemented feature. No migration, endpoint, UI, tests, GitHub Actions, PostgreSQL acceptance or deployment is claimed. Implementation should begin only after the registration semantics are confirmed and the existing audit-ledger write/read patterns are reviewed for idempotent deal-scoped use.

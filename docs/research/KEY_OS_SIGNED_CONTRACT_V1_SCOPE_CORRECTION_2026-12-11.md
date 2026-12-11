# KEY OS — signed-contract V1 scope (corrected)

**Status:** owner-approved product boundary; source implementation updated, acceptance pending.

## Operating model

KEY OS is used only by the agency's own team. The agency cooperates with developers whose legal teams prepare and process transaction documents. KEY OS tracks the agency's commercial workflow and handoff status; it does not duplicate the developer's legal department.

## Contract-signed milestone

- A deal becomes commercially won when an authorized manager confirms that the developer has confirmed signing.
- The confirmation is based on a trusted developer status, notification or communication recorded by the agency. It is not a legal opinion or a page-by-page document review.
- signed_at is required and records the signing date.
- evidence_attachment_id is optional. It may reference a clean, available, integrity-verified file belonging to the same deal, if the agency has a legitimate reason to retain a copy.
- No uploaded file is required to record signing. Do not copy passports, bank statements, income proofs or contracts into KEY OS merely because the developer's legal team uses them.
- Manager-only permission for the contract_signed milestone remains in place. This is a commercial control, not legal approval.

## Attachments

- The existing attachment aggregate and secure technical pipeline remain the only file mechanism; do not create a second document store.
- Any file retained by the agency must pass server-side content validation, malware scanning, SHA-256 integrity verification and scoped access checks before becoming downloadable.
- The manager-review queue remains optional and may be used for internal completeness/quality checks. pending, approved, rejected or changes_requested must not determine whether a developer-confirmed contract can be marked signed.
- Define the agency's purpose, lawful basis, minimum data, access and retention before enabling storage of sensitive client documents.

## Deal handoff checklist

The deal page should track the agency-side operational steps: document requested, received (where the agency legitimately receives it), handed to developer, developer processing, signing confirmed, registration confirmed. Each step records responsible employee, timestamp and optional note. The developer's legal team remains the source of truth for legal processing and registration status.

## Explicit non-goals for V1

- In-house legal review or legal drafting.
- Mandatory manager approval of every uploaded document.
- Mandatory contract upload as a prerequisite to contract_signed.
- E-signature, OCR/AI legal review or automatic legal-document classification.
- A separate legal-document workspace or duplicate attachment store.

## Acceptance criteria

1. Authorized manager can record developer-confirmed signing with a signed date and no attachment.
2. Authorized manager can optionally attach a clean file from the same deal; an attachment awaiting optional internal review does not block confirmation.
3. An attachment from another deal, unavailable file, unscanned file or file without verified SHA-256 cannot be referenced as evidence.
4. Agent cannot mark a deal contract_signed.
5. Same idempotency key with changed date or evidence reference is rejected; exact retry returns the original event.
6. Existing attachment downloads remain blocked until the technical security pipeline makes the file available.


## Existing lifecycle is the V1 handoff checklist

Do not add a separate handoff aggregate or task store for the current process. Reuse the existing append-only deal lifecycle timeline:

- documents_preparation — the agency prepares the minimum required package;
- contract_preparation (displayed as “Оформление у застройщика”) — the package has been handed to the developer and is being processed by its legal team; record handoff details in the existing event note;
- contract_signed — an authorized manager records the developer-confirmed signing date;
- registration — track the developer's registration update;
- completed — operational completion is confirmed.

Each transition already records its actor and timestamp. Use the existing note for a handoff reference or developer update. Add a new structured checklist only if actual agency usage shows that the single lifecycle event plus note is insufficient.

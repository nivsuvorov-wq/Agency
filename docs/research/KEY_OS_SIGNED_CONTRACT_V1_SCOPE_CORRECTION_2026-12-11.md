# KEY OS — scope correction: signed-contract confirmation without AI

**Date:** 2026-12-11  
**Status:** OWNER-APPROVED SCOPE CORRECTION  
**Branch:** feature/key-os-workflow-steps-integrated

## Decision

The owner rejected automatic AI document review for the first release as premature complexity. AI/OCR/document understanding is explicitly deferred. This decision supersedes sections 12–13 and any AI-required implementation steps in `KEY_OS_DEAL_SIGNED_CONTRACT_CONFIRMATION_DESIGN_2026-12-11.md`.

## V1 workflow

1. Agent uploads the contract/document to the existing deal attachment area.
2. Existing technical file checks remain in place (size/type/hash and malware/security scan as currently implemented).
3. Manager opens the uploaded document in the existing deal workspace and manually reviews it.
4. Manager explicitly confirms signing or rejects/returns the document for correction.
5. Only an authorized manager confirmation appends `contract_signed` to the existing `key_deal_lifecycle_events`. Derived commercial outcome becomes `won` at this point.

## Keep the implementation narrow

- Reuse `key_crm_attachments`, existing attachment routes/storage adapter and current deal workspace.
- Reuse `key_deal_lifecycle_events` and the existing lifecycle repository/route.
- Require the selected attachment to belong to the same deal and be technically available/clean before confirmation.
- Record the evidence attachment reference, signed date, confirming manager and event timestamp in the existing lifecycle event/actor fields, with idempotency and audit.
- Preserve manager-only confirmation in V1; agents upload but cannot approve or mark a deal won.
- Do not add a contract aggregate, document subsystem, AI review record, OCR pipeline, AI provider adapter, new queue handler, AI-specific states, or AI-specific UI.
- Do not treat technical malware scan status as legal approval.
- Do not infer `won` from booking, reservation, file upload, or payment.

## Deferred — reconsider only when justified by real usage

AI document review may be evaluated after the manual process is in use and there is evidence of meaningful review workload or recurring errors. At that time, first define the exact user problem and evaluate privacy/provider constraints. AI remains advisory; the manager remains the legal/business decision-maker.

## Implementation gate

This is a scope decision only. No schema migration, API change, UI implementation, test run, deployment or runtime acceptance is claimed by this document. The next implementation step is a minimal source reconciliation of the existing lifecycle command and attachment access/retention behavior, followed by a small, testable implementation slice.

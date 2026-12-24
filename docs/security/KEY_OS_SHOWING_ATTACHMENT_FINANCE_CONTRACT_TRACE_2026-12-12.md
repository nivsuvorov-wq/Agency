# KEY OS — Showing, attachment and finance contract trace

**Date:** 2026-12-12  
**Branch:** \`feature/key-os-phase2-won-milestone-ui\`  
**Status:** STATIC SOURCE TRACE / SELECTED MUTATIONS  
**Product:** \`INTERNAL_ONLY\`

## 1. Evidence

- Local Admin \`public/app.js\`: \`a7461fd8f06150096c36c814623e885009e70962\`.
- Event Core \`server/src/crm-http.mjs\`: \`cecc871419edb29c2d40a892471c4c13aee14c93\`.
- \`crm-repository.mjs\`: \`216c04990e919ecdb63a2b1439036cad66023152\`.
- \`crm-calendar-event-repository.mjs\`: \`2a36d9835e026524a5aaf6b9d7abf1bf27cb5afc\`.
- \`crm-showing-feedback-repository.mjs\`: \`dc7856c7abac688eb121cdf28b1bc2a00994de80\`.
- \`crm-attachment-repository.mjs\`: \`a4108e4f325bf8afdb7679156a1f1f36c475f42e\`.
- \`finance-repository.mjs\`: \`ef451ff767314a0afd6812f203533e96dfbfd9ad\`.
- \`first-slice-crm-runtime.mjs\`: \`159b82f3a8dc46e4f16caac1b4a9e96deae5d73c\`.

## 2. Showing and feedback

| Operation | UI → HTTP contract | Repository behavior | Result |
|---|---|---|---|
| Attendance | \`POST /calendar/events/:id/attendance\`; expectedVersion, attendanceResult, requestId, optional correctionReason | \`recordAttendance\` validates exact keys, completed showing, ended window, responsible-agent scope, optimistic version; manager correction requires reason and is blocked if downstream interaction/task/feedback already exists | MATCHED |
| Event feedback list | \`GET /calendar/events/:id/property-feedback\` | Responsible agent only; showing event only; returns linked properties and version history | MATCHED |
| Event summary + next task | \`POST /leads/:leadId/interactions\`; idempotencyKey, calendarEventId, channel, direction, occurredAt, outcome, notes, nextTask | HTTP allowlist and repository schema match; lead and showing identity/ownership rechecked under row lock; interaction, task, audit and outbox work are transactionally coordinated | MATCHED |
| Per-property feedback | \`POST /leads/:leadId/calendar-events/:eventId/properties/:propertyId/feedback\`; idempotencyKey, reaction, notes, optional correctionReason | Agent-only; responsible agent, held/completed/ended showing, lead/event/property linkage; immutable version history; same-key same-payload replay returns duplicate; changed-payload replay conflicts | MATCHED |

### Workflow atomicity boundary

The UI submits the event-level interaction/next-task command first, then submits property feedback rows sequentially as separate HTTP requests. Each server command is transactionally safe and idempotent within its own command boundary, but the complete multi-property feedback form is **not one cross-command transaction**.

The UI remembers event summary completion and per-property request keys in page state. This supports retry during the same page session, and the feedback list can rediscover whether the event summary exists after reload. A failure partway through the property loop can nevertheless leave a valid partial result: the event summary and some property reactions may already be committed.

This is not automatically a data-integrity defect. It is an explicit workflow contract that needs product acceptance and a clear partial-success/recovery message in the UI.

## 3. Attachments and document review

| Operation | UI → HTTP contract | Repository behavior | Result |
|---|---|---|---|
| List attachments | GET with parentType, parentId, limit | Parent record scope is checked; agent access is restricted to assigned lead/contact/deal scope | MATCHED |
| Upload intent | POST exact parentType, parentId, filename, mediaType, byteSize, idempotencyKey | 50 MiB cap; MIME allowlist; safe filename; parent write authorization; idempotent intent; private signed upload URL | MATCHED |
| Object upload | Direct PUT to signed object URL with credentials omitted | Bypasses BFF intentionally; signed URL controls object upload | MATCHED |
| Complete and scan | POST complete with empty JSON body | Verifies object size/ETag, validates content signature, scans with configured scanner, hashes content, quarantines failures, promotes clean object, writes audit | MATCHED |
| Review queue | GET limit=50 | Manager-only queue of clean files awaiting internal decision | MATCHED |
| Review | POST decision and optional note | Manager-only; decision vocabulary enforced; note required for reject/changes; row lock and pending-state guard | MATCHED |
| Download | GET download | Parent-scope check and available-state check before issuing signed URL; audit recorded | MATCHED |

UI advertises up to 50 MB and the repository's \`MAX_BYTES\` is 50 MiB. The UI's file type map is narrower than the server's validation policy; no unsafe widening was found in the visible UI.

### Attachment retry gap

The manager review command does not accept an idempotency key. After a successful review whose HTTP response is lost, retrying the same decision returns \`attachment_review_already_resolved\` (409), rather than a duplicate-success response. The underlying state remains correct, and refreshing the queue removes the resolved item, but the UI can temporarily report an error for an operation that actually committed.

Track as **ATT-RETRY-01 / P1**: add safe same-decision replay semantics or make the client reconcile the current review state on 409 before presenting failure. Do not permit a second, conflicting review decision.

## 4. Finance commands

All UI finance writes were compared with the HTTP allowlists and \`finance-repository.mjs\` command validators:

| Command | UI payload normalization | HTTP/repository result |
|---|---|---|
| Commission basis | \`evidenceRef\` converted to \`evidenceRefs[]\`; expectedCommission string; optional fields normalized to null; idempotencyKey | MATCHED; confirmed basis requires positive amount and evidence |
| Commission receipt | dealId, movementDate, amount, currency, optional counterparty/account/purpose, idempotencyKey | MATCHED; canonical movement type is fixed server-side to commission_receipt/inflow |
| Reconciliation | movementId, evidenceRef, requestId | MATCHED; actor and finance action checked; repository locks movement and treats same evidence on already-reconciled movement as duplicate |
| Agent allocation | dealId, ratePercent, idempotencyKey | MATCHED; confirmed commission basis required; booking agent resolved from canonical deal |
| Agent payout | dealId/agentId/currency from selected canonical row; compensationMonth normalized to first day; movementDate/amount/idempotencyKey | MATCHED; allocation-agent/currency checks and payout ceiling based on reconciled receipts less refunds and prior payouts |
| Expense | amount, currency, category, status, costType, costClass, deal/date/description/evidence fields, idempotencyKey | MATCHED; direct costs require deal; planned/accrued states require corresponding dates |
| Expense payment | expenseId from row; currency from row; movementDate, amount, optional metadata, idempotencyKey | MATCHED; accrued expense and currency required; cumulative payments cannot exceed expense amount |

Runtime composition injects mandatory finance policies which re-check manager role and the named action through the authorization runtime. HTTP handlers independently enforce manager role, mutation integrity and named action. Finance command repository derives actor from trusted principal and locks canonical records/commands.

No definite UI payload mismatch was found in these commands.

## 5. Findings and follow-up IDs

1. **SHOW-PARTIAL-01 / P1 — Multi-request showing feedback is not atomic as a whole.** Define product-accepted partial completion and recovery UX; do not merge commands into a larger transaction without a separate design.
2. **ATT-RETRY-01 / P1 — Document review retry ambiguity.** Same-decision replay should reconcile to success; conflicting decisions must remain blocked.
3. **FIN-RETRY-01 / P1 — Cross-session retry behavior.** Finance write idempotency keys are kept on form elements in the browser. Same-page retries are protected; after reload a fresh key is generated. Decide whether this is acceptable for operator-entered receipts, expenses and payouts or whether durable command-intent recovery is required.
4. **FIN-READ-01 / P0 acceptance — Finance read model projection and scope.** This pass checked selected write commands and route-level manager gates; it did not exhaustively trace all finance read-model SQL, aggregate semantics, export or period boundaries.
5. **SHOW-ACCEPT-01 / P0 acceptance — Calendar and showing runtime acceptance remains NOT_RUN.**
6. **ATT-ACCEPT-01 / P0 acceptance — Object storage, scanner, promotion, review and download acceptance remains NOT_RUN.**
7. **FIN-ACCEPT-01 / P0 acceptance — Finance transaction, reconciliation, refund and payout race acceptance remains NOT_RUN.**

## 6. Verification boundaries

- Static source review only.
- Existing tests: authored, **NOT_RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- No claim of production readiness or end-to-end operational integration.


## Current-main capability boundary — 2026-12-24 (G171)

This document is explicitly a static source trace of feature/key-os-phase2-won-milestone-ui. Its MATCHED UI/HTTP/repository rows describe that branch snapshot only; they are not current-main route or runtime evidence.

- Current main's first-slice-crm-runtime does not compose calendar-event, showing-feedback, attachment, deal-lifecycle/document-register or Finance repositories/read models. Current crm-http and Local Admin BFF do not expose those route families; current app.js is the smaller first-slice UI and has no calendar/showing, attachment-review or Finance workflow surface.
- Supporting migrations for calendar/showing, attachment scanning, deal lifecycle/document register and finance evidence remain outside active manifest 001–025 in deferred donor directories. The current manifest is the only active Event Core migration sequence.
- SHOW-PARTIAL-01, ATT-RETRY-01 and FIN-RETRY-01 remain useful branch-specific design/recovery issues if those features are reconsidered; they are not proof that the flows are available on current main. Preserve them as future design provenance, not current accepted capability.
- Current product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No test, Actions, PostgreSQL, migration, browser, runtime, storage, scanner, finance operation or deployment acceptance is claimed.

Disposition: KEEP this trace as branch-specific contract evidence. Current-main capability status is governed by Release Control, Implementation Catalog, Source Manifest and the current-main security traces. No code, route, policy, UI, schema or data changed.

# KEY OS — P0 UI payload contract trace

**Date:** 2026-12-12  
**Branch:** \`feature/key-os-phase2-won-milestone-ui\`  
**Status:** STATIC SOURCE TRACE / SELECTED P0 COMMANDS  
**Product:** \`INTERNAL_ONLY\`

## 1. Evidence

- Local Admin \`public/app.js\`: \`a7461fd8f06150096c36c814623e885009e70962\`.
- Event Core \`server/src/crm-http.mjs\`: \`cecc871419edb29c2d40a892471c4c13aee14c93\`.
- Event Core \`server/src/buyer-matching-repository.mjs\`: \`0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa\`.
- Scope is limited to selected first-release buyer-journey mutations. This does not cover every UI request.

## 2. Payload compatibility findings

| Command | UI caller | Server validation / repository | Static result |
|---|---|---|---|
| Lead create | \`app.js:3508–3516\` | \`crm-http.mjs:601–640\`; manager-only, exact top-level allowlist, either contactId or contact object, whitelisted attribution keys and string values, action authorization | MATCHED |
| Lead assignment | \`app.js:2919–2965\` | \`crm-http.mjs:685–737\`; exact body and taskHandoff key allowlists, expected versions, requestId, trusted assignment runtime | MATCHED |
| Lead detail update | \`app.js:3471–3485\` | \`crm-http.mjs:1505–1533\`; exact requestId/expectedVersion/changes shape and six allowed string fields, manager-only | MATCHED |
| Buyer requirement save | \`app.js:1660–1676, 3170–3182\` | \`crm-http.mjs\` delegates to \`buyerMatchingRepository.save\`; \`buyer-matching-repository.mjs:42–72, 150–176\` has exact field allowlist and typed normalization | MATCHED |
| Shortlist add/update | \`app.js:1686–1702, 3184–3195\` | \`crm-http.mjs:788–805\`; exact add/update allowlists; repository checks active requirement, available canonical property and item identity | MATCHED WITH POLICY GAP |
| Calendar event create | \`app.js:3065–3069\` | \`crm-http.mjs:1547–1561\`; exact event payload allowlist and eventPurpose/responsibleAgentId validation; repository validates linked lead, attendees and property IDs | MATCHED |
| Deal booking | \`app.js:3330–3344\` | \`crm-http.mjs:816–845\`; exact booking allowlist, manager-only, mutation verification, canonical deal command repository and current-responsible-agent policy | MATCHED |

### Lead create

UI sends exactly the accepted top-level fields: requestId, either contactId or contact, source/channel/property/interestType/interest/status, and attribution. Attribution is assembled from the seven accepted UTM/referrer keys. Event Core rejects unknown top-level and attribution keys.

### Assignment

The UI's reassignment form sends targetAgentId, expectedCurrentAssigneeId, expectedLeadVersion, requestId, reason and taskHandoffs. Each handoff contains taskId, expectedAssigneeId, expectedVersion and newAssigneeId, matching the HTTP allowlist. The simple initial-assignment form omits reason/taskHandoffs, which are optional.

### Buyer requirement

The form explicitly converts numeric range fields to numbers/null, districts and payment methods to arrays, propertyTypeExplicit to boolean, mortgagePreferred to boolean/null, and importance.* controls to a criterionImportance object. The repository accepts these names and validates enumerations, arrays, date and numeric ranges. Notes and status are also in the repository's allowlist.

The HTTP handler delegates schema validation to the repository rather than repeating the schema at the transport layer. This is a deliberate layered implementation, but it means transport-only contract tests must exercise the repository-backed path.

### Shortlist

The add form sends propertyId (and optional position/note/requestId); the update form sends status/note (and requestId). These fit the handler/repository allowlists. Repository add requires an active buyer requirement and an available canonical property.

**Existing product-policy gap:** update validation does not yet enforce a complete predecessor-state transition graph for every shortlist status. Do not silently add one; obtain product-owner approval and then implement the transition matrix. The reaction/feedback flow must not silently auto-transition shortlist status.

### Calendar showing

The create form sends leadId, title, startsAt, endsAt, description/location, attendeeIds, eventPurpose, responsibleAgentId, propertyIds and requestId. The HTTP handler accepts those keys. Repository source enforces canonical property IDs and bounded/unique list constraints. Runtime acceptance remains NOT_RUN.

### Deal booking

The UI sends idempotencyKey, bookingAgentId, bookedAt, projectRef, propertyRef, propertyId and projectId. The HTTP handler accepts those exact keys and restricts booking to managers; runtime composition and canonical repository enforce that the selected booking agent is the lead's current responsible agent and that the property remains bookable/available under transaction locks.

## 3. Contract gaps to track

1. **BUY-PAYLOAD-01 / P1 — Buyer requirement retry semantics:** \`requestId\` is written into the audit event by \`buyerMatchingRepository.save\`, but the save path does not use it as an idempotency key. A retried save may write another audit event for the same logical user action. Decide whether this is acceptable or add request-level idempotency.
2. **BUY-SHORTLIST-01 / P0 policy gate:** complete predecessor-state transition matrix for shortlist status is not implemented. Product owner decision required before changing it.
3. **BUY-PAYLOAD-02 / P0 acceptance:** selected command payloads are statically compatible, but no HTTP/runtime/PostgreSQL/browser tests were executed in this pass.
4. **BUY-PAYLOAD-03 / P1:** exact response projections consumed by UI and all error/retry branches remain to be mapped.
5. **BUY-PAYLOAD-04 / P1:** inspect all remaining commands (interaction, showing attendance/feedback, attachment intent/complete/review, finance, KPI, automation, metadata writes) with the same payload-level standard.

## 4. Verification boundaries

- Static source review only.
- Existing tests: authored, **NOT_RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- No claim of production readiness or end-to-end operational integration.


## 5. Current BFF disposition and booking-boundary correction — 2026-12-12

This selected payload trace is an earlier static snapshot. Its `MATCHED` labels for buyer requirement/shortlist writes and lead-to-deal booking mean only that the then-inspected UI payload shape matched an Event Core handler/repository shape; they do **not** mean those commands are currently approved or callable.

Current release disposition (Release Control §§47.25–47.28 and D-05 §10.2):
- Buyer requirement PUT and shortlist POST/PATCH are absent from the active BFF allowlist and gated in place in the preserved UI. Their action policy/transition contract remains owner-decision-gated; do not activate or add action grants by inference.
- Lead-to-deal booking POST is absent from the active BFF allowlist and gated in place. The domain command is a record of developer-confirmed external booking, not a KEY OS inventory reservation. KEY OS must not lock, block, reserve or guarantee apartment availability. Any booking evidence-field additions remain subject to the owner decision in the Release Control.
- The current BFF contains 76 route patterns; the earlier 85-pattern count and source hashes in §§1–2 are historical.
- Calendar attendance and attendee-response now use migration 074's shared actor-scoped idempotency ledger with create/update; source tests and PostgreSQL assertions are authored and wired, NOT_RUN.

The payload-shape trace remains useful historical evidence, but it does not authorize these blocked operations or override current route/policy containment. No test, CI/Actions, PostgreSQL, migration, server, browser, deployment or real-data operation was run.

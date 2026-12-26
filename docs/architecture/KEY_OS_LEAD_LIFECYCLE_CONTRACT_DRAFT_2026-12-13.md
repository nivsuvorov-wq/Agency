# KEY OS — Lead lifecycle contract (draft)

**Status:** owner-approved lifecycle semantics (2026-12-13); detailed transition graph, permissions and implementation remain gated.  
**Scope:** first agency CRM slice (up to 10 people).  
**Source baseline:** Event Core `key_leads`, CRM scope/creation repositories, first-slice action policy, canonical `key_deals` and the program roadmap.  
**Current repository/product status (2026-12-24):** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. The `INTERNAL_ONLY / NOT PRODUCTION APPROVED` label in the original 2026-12-13 draft records the historical release boundary at that date; it is not the current repository-visibility label. Public source does not authorize real client data, production migrations or deployment.

> **Current business-scope override (owner clarification, 2026-12-13):** first-release request type is buyer `purchase` only, working with developer-owned supply. Any historical sections below that mention seller/owner-side `sale`, seller intake, seller-owned property, owner mandates or secondary-market workflows are superseded and are not implementation requirements. Investment remains a purchase purpose; rental remains unresolved/manager review and is not relabelled as purchase. Do not add seller fields to intake or buyer request details.

## 1. Purpose

Define the boundaries between a lead's operational work state, qualification result, commercial outcome and archive state. These are separate dimensions. A single overloaded `status` field must not represent all four.

The owner approved the four-dimension model and the meaning of `closed` on 2026-12-13. This document does not add routes, migrations, UI controls or workflow triggers. Detailed transitions, permissions, archive rules and implementation remain gated pending their separate decisions.

## 2. Current source facts

The current base schema `sql/001_init.sql` already contains:
- `status`, default `new`;
- `qualification_status`, default `pending`;
- `disqualification_reason`, default empty string;
- assignment and next-action fields.

The current manual lead repository accepts operational statuses `new`, `in_progress`, `qualified`, `closed`, and does not write qualification fields. Scoped lead reads return both `status` and `qualification_status`. No dedicated qualification command, qualification audit event or archive command was found in the reviewed Event Core surface.

Migration `017_lead_assignment.sql` adds `assignment_version`; this version protects assignment/handoff concurrency. It is not automatically a general lifecycle version.

The owner-approved first-slice action map currently contains lead read/create/assign/reassign and interaction/task actions; it has no qualification, close, archive or restore capability.

## 3. Four independent lifecycle dimensions

| Dimension | Meaning | Existing canonical representation | Proposed values / rule |
|---|---|---|---|
| Operational work status | Whether agency work on the lead is active or finished | `key_leads.status` | `new`, `in_progress`, `closed`; `closed` means agency work is finished regardless of sale result. Existing `qualified` value is retained for compatibility pending a separate transition/migration decision |
| Qualification result | Whether the enquiry is a real/appropriate buyer opportunity | `qualification_status` + `disqualification_reason` | `pending`, `qualified`, `disqualified`; reuse existing columns after constraints/data preflight |
| Commercial outcome | Whether the commercial opportunity succeeded or failed | Canonical deal lifecycle / manager-confirmed signed-contract milestone | `won` / `lost` belong to the commercial/deal outcome, never to lead work status. Booking alone is not won |
| Archive state | Whether the lead is excluded from active work but retained for history | No verified archive field/command in this slice | Separate soft-state lifecycle; not implemented |

### 3.1 Operational status

Keep the existing stored values for compatibility during the first slice. Do not silently reinterpret `qualified` as the qualification result: the separate `qualification_status` field is authoritative for that question.

**Owner-approved meaning:** `closed` means the agency's active work on the lead is finished, regardless of commercial result. It does not mean `disqualified`, `lost`, `won`, deleted or archived. The sales outcome is recorded separately in the deal lifecycle.

Candidate transition graph for owner discussion only (the meaning of `closed` is approved, but the transition graph is not):
- `new → in_progress`;
- `in_progress → qualified`;
- `qualified → closed`.

Backward transitions, direct transitions, reopening, and whether `closed` is terminal require explicit owner decision. No generic PATCH or status constraint should be added until the graph and correction path are approved.

### 3.2 Qualification result

Candidate minimal values are `pending`, `qualified`, `disqualified`.

Proposed semantics:
- `pending`: no recorded qualification decision yet;
- `qualified`: the agent has established that the enquiry meets the agency's agreed qualification threshold;
- `disqualified`: the enquiry does not meet the agreed threshold or is otherwise not a valid sales opportunity; a concise reason is mandatory.

Proposed write rules:
- dedicated command only; do not smuggle qualification fields through generic lead-details updates;
- assigned active agent may qualify their own lead;
- manager may correct qualification on any agency lead, with an explicit reason for correction;
- admin/operations receive no implied permission;
- lock the lead row, verify current assignment/role and expected lifecycle version, then write state + before/after audit in one transaction;
- exact idempotent retry returns the original result; same key with changed payload conflicts;
- never auto-qualify from free text, a phone call outcome or an AI score;
- do not auto-change operational status, next action, tasks, lead owner or deal state as a side effect of qualification.

These permissions and correction semantics are proposals, not owner-approved policy. Existing `assignment_version` must not be repurposed as a general lifecycle version. Prefer a dedicated monotonic `lifecycle_version` (or an explicitly approved common record version) so qualification/status writes do not interfere with assignment/handoff concurrency.

### 3.3 Commercial outcome

Keep booking, signed contract and later transaction completion distinct. The owner-approved conceptual outcome labels are `won` and `lost`, stored in the commercial/deal dimension, not in lead work status:
- `key_deals` remains the canonical booking identity; a booking does not itself mean `won`;
- `won` means the roadmap's manager-confirmed signed-contract milestone; `lost` means the commercial opportunity did not complete successfully under a separately defined loss reason/evidence policy;
- the program roadmap defines manager-confirmed signed contract as the sales `won` milestone;
- registration and operational completion remain later milestones;
- do not add `won` to the lead operational status enum or infer it from booking creation.

The separation of `won`/`lost` from `closed` and `disqualified` is approved. The nine-key controlled commercial lost-reason vocabulary recorded in the 2026-12-12 owner-approved design baseline is: `buyer_declined`, `request_no_longer_relevant`, `chose_alternative`, `budget_or_financing_unavailable`, `no_matching_inventory`, `service_scope_mismatch`, `duplicate_request`, `invalid_contact`, and `do_not_contact`. This vocabulary is distinct from the operational reason for setting lead work status to `closed`, and from the separate deal-level loss-reason proposal in `KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md`. `do_not_contact` is a hard contact restriction and never an exchange route; `duplicate_request` is an administrative disposition. Evidence, correction, authorization and storage/API mapping remain gated; this design baseline does not authorize implementation. `lost` must not be inferred merely from `closed` or `disqualified`.

### 3.4 Archive state

Archive is not deletion and not a qualification result. A future archive command should:
- preserve the lead, contact, interactions, tasks, deals, assignment history and audit history;
- keep the original business timestamps and identifiers;
- record actor, time, reason, request ID and before/after state;
- exclude archived leads from active agent work queues by default while retaining authorized manager/history access;
- require a distinct restore command with an explicit reason and assignment revalidation.

Open tasks must never disappear silently when a lead is archived. Owner decision required:
- conservative option: block archive until every open task is completed/cancelled;
- explicit-disposition option: require a per-task action (retain visible, reassign, or cancel with reason) in the same transaction.

No archive column, route or UI should be introduced until the owner selects the open-task policy, visibility rules and restore behavior. Migration 020's hard-delete RESTRICT controls are not an archive implementation.

## 4. Proposed command boundaries

| Command | Proposed actor scope | Preconditions | Atomic result |
|---|---|---|---|
| `qualifyLead` | Assigned agent | Pending/allowed current qualification state; expected lifecycle version | Qualification state + audit |
| `disqualifyLead` | Assigned agent | Non-empty reason; expected lifecycle version | Disqualified state/reason + audit |
| `correctLeadQualification` | Manager | Explicit correction reason; expected lifecycle version | Before/after state + audit |
| `changeLeadWorkStatus` | To be decided | Approved transition graph; reason/evidence where required | Operational status + audit |
| `archiveLead` | To be decided | Approved open-task disposition; archive reason | Soft archive + audit |
| `restoreLead` | To be decided | Explicit reason; active assignment validation | Restore + audit |

Names are illustrative; do not add them to the action policy until owner approval. No generic lead update route should be used to bypass these command boundaries.

## 5. Transaction and audit contract

For every approved lifecycle mutation:
1. Validate exact command shape, request/idempotency key and allowed fields.
2. Resolve actor from trusted server session; ignore caller-supplied actor/owner IDs.
3. Lock the lead row and verify current record scope/assignment under the lock.
4. Verify expected lifecycle version and legal transition.
5. Apply only the selected lifecycle dimension; do not mutate unrelated dimensions implicitly.
6. Write an allowlisted audit event in the same transaction, including actor, lead ID, dimension, before/after values, reason code/text as approved, request ID and timestamp. Never copy contact PII or interaction notes into audit.
7. Commit the idempotency receipt with the state and audit. Audit failure rolls back the state change.
8. Return 409 on stale version or changed-payload key reuse; exact retry returns the original committed result.

The append-only audit ledger and existing transaction patterns are the implementation baseline; this contract does not claim lifecycle commands exist.

## 6. Required owner decisions before implementation

1. **Approved:** `closed` means agency work on the lead is finished regardless of commercial outcome. Still decide whether the legacy operational `qualified` value should remain, be relabeled in UI, or be migrated to a less ambiguous term.
2. Approve the candidate qualification states and whether qualification can be corrected from `qualified` or `disqualified` back to another state.
3. Approve agent/manager qualification permissions and whether manager corrections require a mandatory reason.
4. Decide whether qualification changes trigger any workflow/task changes. Default recommendation: no automatic task cancellation, status change, owner change or deal mutation.
5. Approve the operational status transition graph and reopening/correction policy.
6. **Approved separation:** `won`/`lost` are commercial outcomes, separate from `closed` and `disqualified`. Still define loss/no-sale reasons, evidence, and correction rules.
7. Choose archive open-task behavior, archived-record visibility and restore/assignment behavior.
8. Decide whether a dedicated `lifecycle_version` is added or a common record version is approved; do not reuse `assignment_version` without explicit concurrency analysis.

## 7. Acceptance plan after approval

- Every allowed transition succeeds; every unapproved/invalid transition is rejected.
- Agent cannot qualify or mutate another agent's lead; manager scope matches the approved policy; admin/operations are denied unless separately approved.
- Missing disqualification/correction reason is rejected.
- Concurrent assignment and qualification do not overwrite each other; stale lifecycle version conflicts.
- Concurrent identical requests and lost-response retries create one state change and one audit event.
- Same idempotency key with changed payload returns conflict.
- Audit insert failure rolls back the lifecycle mutation.
- Qualification does not implicitly alter operational status, open tasks, assignment, deal booking or won milestone.
- Archive/restore acceptance proves no orphaned or hidden open tasks and complete history preservation.
- Tests use synthetic data in the guarded disposable PostgreSQL 16 target only.

## 8. Explicit non-goals

No lead scoring, automatic disqualification, AI qualification, generic workflow engine, bulk archive, hard deletion, qualification questionnaire, contact merge, or additional financial-agent scope is introduced by this draft.

**Current disposition:** lifecycle semantics approved; implementation remains design-gated. No lifecycle migration, mutation route, UI control, permission grant or production change is authorized by this document.


## 9. Proposed operational transition graph (DESIGN ONLY)

The following is the recommended minimal graph for the first agency slice. It is a proposal for owner review, not an authorization to change production behavior.

```text
new ── start work ──> in_progress ── finish agency work ──> closed
                         ^                                  |
                         └──── manager reopen + reason ─────┘
```

Rules proposed:
- `new → in_progress`: assigned active agent may start work; manager may do so for an unassigned lead or operational correction.
- `in_progress → closed`: assigned agent or manager may finish agency work; a structured operational close reason is required. It is not the commercial `lost` outcome and must not silently reuse the nine-key commercial lost-reason vocabulary. The three-distinct-days inactive-exchange threshold and manager-only routing are governed by [Manager Lead Dispatch and Capacity Design](../operations/KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md): the manager owns the exchange queue and manually assigns a selected active agent; agents cannot browse or self-claim exchange leads.
- `closed → in_progress`: manager-only reopen with mandatory reason. Reopening does not restore a prior deal state, reassign the lead, recreate tasks or change qualification automatically.
- Direct `new → closed`, arbitrary backward transitions and agent reopening are rejected in the minimal model.
- Repeating the same committed command with the same idempotency key returns its original result. Reusing the key with a different payload conflicts.
- Every mutation checks a dedicated lifecycle version under the lead row lock and writes an allowlisted audit event in the same transaction.

No new `qualified` operational transition is proposed. Qualification is represented by `qualification_status`, independently of whether work is currently active.

## 10. Legacy compatibility and source findings

The reviewed source confirms:
- `key_leads.status` currently defaults to `new`; `qualification_status` defaults to `pending`.
- `manual-lead-repository.mjs` currently accepts `new`, `in_progress`, `qualified`, and `closed` from the create command. The HTTP adapter also allows a caller-supplied `status` on manual lead creation.
- Lead read repositories expose both `status` and `qualification_status`.
- No lifecycle mutation command, lifecycle-specific action permission, or dedicated `lifecycle_version` was found in the reviewed first-slice runtime.

Compatibility recommendation:
1. Preserve all existing stored `qualified` values unchanged during the first compatibility stage. Do not bulk-map them to `in_progress`, `closed`, or `qualification_status='qualified'`: the old value's historical meaning cannot be safely inferred from the current schema alone.
2. Treat legacy `status='qualified'` as a read-compatible legacy state. Do not allow new writes of this operational value after the new command is introduced. Existing records require a measured inventory and an explicit, reversible mapping plan before any migration.
3. New lead creation should always start at `new`; caller-supplied operational status must be removed from the create payload. This prevents creation from bypassing the transition graph.
4. Keep `qualification_status` authoritative for qualification. Do not infer it from `status='qualified'` or vice versa.
5. Before migration, count rows by both status fields, inspect consumers (UI, reports, exports, integrations and tests), identify unknown values, and produce a dry-run mapping report. No row should be rewritten if the mapping is ambiguous.
6. Add a dedicated `lifecycle_version` (or an explicitly approved common record version) before concurrent lifecycle writes. Keep `assignment_version` exclusively for assignment/handoff concurrency.

## 11. Proposed command authorization matrix (NOT OWNER-APPROVED)

| Operation | Agent | Manager | Admin / operations |
|---|---|---|---|
| Start own assigned lead | Allow | Allow within agency scope | Deny |
| Start unassigned lead | Deny | Allow | Deny |
| Close own assigned lead | Allow with reason | Allow with reason | Deny |
| Close another agent's lead | Deny | Allow with reason | Deny |
| Reopen closed lead | Deny | Allow with mandatory reason | Deny |
| Change qualification on own assigned lead | Candidate: allow | Candidate: allow | Deny |
| Correct another agent's qualification | Deny | Candidate: allow with mandatory reason | Deny |

All agent permissions are evaluated against current assignment under the same lead-row lock as the mutation. Manager permissions are revalidated against the trusted principal. No permission is inferred from role names alone; named action grants must be explicitly approved and added to the policy.

## 12. Implementation gates and explicit non-changes

Before source implementation, owner approval is still required for:
- the operational graph and close/reopen permissions;
- the allowed close-reason vocabulary and whether free text supplements it;
- treatment of legacy `qualified` rows after the inventory;
- qualification transition/correction rules and actor permissions;
- whether a close operation must be blocked while open tasks exist, or require explicit task disposition;
- lifecycle-version scope and audit event names.

Until those decisions are approved:
- no migration, lifecycle route, UI control, action grant or source behavior is changed;
- existing lead rows are not rewritten;
- manual lead creation's current caller-supplied status is documented as a transition-graph bypass to remove in the implementation phase;
- the release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 13. Qualification model — proposed first-slice policy (DESIGN ONLY)

### 13.1 State model

Keep the existing independent field `qualification_status` with the minimal values:
- `pending`: qualification has not been completed or the available evidence is insufficient;
- `qualified`: the lead represents a real, serviceable real-estate request that the agency can work;
- `disqualified`: the request is confirmed not serviceable under the agency's approved scope, or is a verified duplicate/invalid submission.

Qualification is not a sales stage and does not change operational `status`, owner, tasks, deal status, booking, or commercial outcome.

### 13.2 Qualification checklist

A qualified decision should be based on a recorded, relevant set of facts, not an agent's intuition. The proposed common checklist is:
1. **Identity/contactability:** there is a usable contact channel and the person can be contacted through an approved channel. Do not copy unnecessary personal data into qualification notes.
2. **Real-estate intent:** the person has a stated property-related request (buy, sell, rent, invest, or another service explicitly supported by the agency).
3. **Request scope:** property type, geography and service are within the agency's current approved offering, or a valid referral route exists.
4. **Requirements:** the essential requirements for this request type are understood well enough to propose a relevant next step. For a buyer this may include property type/area, budget range or financing constraints, and timing; for a seller it may include property type/location, ownership/authority to discuss the sale, and expected timing. Do not require every field when it is not relevant.
5. **Next step:** a concrete next action is agreed or identified, with an owner and due date where follow-up is needed.

Checklist fields are evidence prompts, not a rigid score. A missing budget or exact move date alone must not automatically disqualify a lead. Never use protected or sensitive personal characteristics as qualification criteria.

### 13.3 Disqualification reason taxonomy (proposed closed set)

A disqualification command must supply exactly one primary reason code:
- `duplicate` — verified duplicate of an existing lead/contact; link to the canonical record where the product supports it;
- `invalid_contact` — supplied contact channel is demonstrably invalid or unusable after verification;
- `no_real_estate_intent` — person confirms there is no relevant property request;
- `outside_service_scope` — request is outside the agency's approved geography, property or service scope;
- `requirements_incompatible` — confirmed requirements cannot be served by current agency inventory/services; a mere unknown budget is not enough;
- `other_approved` — reserved for a manager-approved reason with mandatory explanation; avoid free-form agent-defined categories.

Do **not** use `no_response` as a disqualification reason by default. No response is an activity/closure outcome only after a separately approved contact-attempt policy is satisfied. Do not use `opt_out` as disqualification: communication preference/consent is a separate contact restriction and must suppress prohibited outreach without distorting lead-quality metrics. Do not disqualify for lack of budget information, financing uncertainty, language, disability, age, family status, nationality, religion or other protected/sensitive traits.

### 13.4 Transitions and corrections

Proposed state graph:
```text
pending ── sufficient evidence ──> qualified
pending ── confirmed reason ──────> disqualified
qualified ── new contradictory evidence / correction ──> pending or disqualified
disqualified ── new evidence / manager review ──────────> pending or qualified
```

- A state change away from `pending` requires a reason code and a concise evidence summary.
- Reversal/correction from `qualified` or `disqualified` requires a manager action, mandatory correction reason and reference to the new/previous evidence; preserve the full history rather than overwriting the old decision.
- An agent may make the initial qualification decision only for a currently assigned lead, subject to an explicitly approved named action grant. Manager may review agency-wide and correct with a mandatory reason. Admin/operations remain denied unless separately approved.
- Requalification must not automatically reopen operational work, recreate tasks, change assignment or mutate a deal.
- If a disqualified lead later becomes serviceable, record a new qualification decision against the same lead only after duplicate/reopen policy is approved; do not silently create a second lead or erase the earlier disqualification.

### 13.5 Persistence and audit requirements

The existing `disqualification_reason` text column is not sufficient as the long-term audit model. Before implementation, choose either a constrained reason-code column plus evidence summary, or a dedicated append-only qualification-decision table. Preferred design: append-only `key_lead_qualification_events` (or equivalent) with lead ID, prior/new state, reason code, evidence summary, actor, request/idempotency ID, timestamp and decision version. Keep sensitive contact details and interaction notes out of the audit payload.

The command must:
- lock the lead row and re-check current assignment/manager scope;
- use a dedicated qualification version or a shared lifecycle version, never `assignment_version`;
- enforce a closed payload and allowlisted reason codes;
- serialize idempotency by actor/request key; same key/same payload returns original result, changed payload conflicts;
- update the current qualification projection and append the event in one transaction;
- roll back both if event/audit insertion fails;
- reject stale versions with 409 and reject missing evidence/reason with 400.

### 13.6 Decisions still requiring owner approval

This is a product proposal, not owner approval. Confirm:
1. Whether the supported request types for first release are buyer-only or include seller/rent/investment/referral requests.
2. Whether the checklist above is sufficient and which buyer/seller fields are mandatory by request type.
3. Whether the reason-code taxonomy is complete and whether `other_approved` should exist in the first release.
4. Whether agents may make initial qualification decisions and managers alone may reverse/correct them.
5. Whether requalification happens on the same lead or requires a manager-controlled reopen/new-lead workflow.
6. Whether a separate append-only qualification history table is approved for the first release.

Until these decisions are approved, no schema, route, action grant, UI control or existing row is changed.


## 14. First-release request-type scope (RECOMMENDATION — OWNER CONFIRMATION REQUIRED)

For the first agency slice (up to 10 people), recommend supporting two explicit lead request types:
- `purchase` — buyer-side request, including new-build and secondary-market property;
- `sale` — owner-side request to sell an existing property.

Treat investment intent as a purchase subtype/intent attribute where the actual workflow is property acquisition. Do not create a separate investment pipeline in the first release. If an investment enquiry requires advisory, yield modelling, commercial property or other services outside the approved purchase workflow, route it to manager review rather than force it through buyer qualification.

Defer `rent` (tenant/landlord rental workflow) from first-release qualification. Rental workflows have materially different supply, response, viewing, contract and repeat-cycle requirements. Do not classify rental enquiries as disqualified merely because the first release does not support them; use a distinct `out_of_scope_pending_referral`/manager-review disposition only if the owner approves such a value, otherwise leave qualification pending and record a manager-owned routing task.

### Request-type-specific evidence prompts

**Purchase**
- property category and preferred geography;
- budget range or financing constraints, when known;
- key requirements (rooms/area/condition/development or secondary market);
- purchase horizon/urgency, if known;
- next agreed action (consultation, selection, viewing, mortgage discussion or follow-up).

**Sale**
- property category, location and basic property characteristics;
- whether the person is the owner or authorized representative (do not collect documentary proof at qualification unless a later transaction step requires it);
- expected price/range if known;
- intended sale timing and any known encumbrance/occupancy constraints relevant to serviceability;
- next agreed action (consultation, valuation, document checklist or property visit).

No single missing budget, price expectation or exact timing is an automatic disqualification. Qualification should reflect serviceability and a real request, not completeness of every field. Do not collect passport, bank, health or other sensitive documents as part of lead qualification.

### Data model guidance

Keep one lead record and a request-type discriminator; do not create separate buyer/seller lead tables. Request-type-specific fields should be sparse/optional and validated by type. Preserve `interest_type` and `interest` compatibility until a migration inventory confirms whether they can represent the proposed discriminator without ambiguous remapping. No enum constraint or backfill is authorized at this stage.

**Decision gate:** this is a recommended first-release scope, not an owner-approved business decision. Confirm buyer + seller in first release, investment as purchase intent, and rental deferred. Until confirmation, no source/schema/UI/action changes.


## 15. Owner-approved first-release request-type scope (2026-12-13)

**Owner decision:** approved the proposed first-release request-type scope:
- `purchase`: buyer requests for new-build and secondary-market property;
- `sale`: owner-side requests to sell an existing property;
- investment acquisition is represented as an intent/subtype within `purchase`, not a separate pipeline;
- `rent`: tenant/landlord rental workflows are deferred beyond the first release.

A rental enquiry received during the first release must not be automatically marked `disqualified` merely because the agency's rental workflow is deferred. It remains pending for manager review/referral under a future explicit routing policy. No unsupported routing enum or automatic task behavior is implied by this decision.

This approval is limited to **business scope**. It does not approve the detailed qualification checklist, reason-code taxonomy, actor permissions, correction/requalification semantics, database representation, migration, API, action grants or UI. Those remain separate decision gates. Existing `interest_type` and `interest` values must be inventoried before mapping to the approved `purchase` / `sale` discriminator; no backfill or constraint is authorized by this decision.


## 16. Existing request-field compatibility inventory (static source review)

Reviewed the current schema and both lead-ingress paths:
- `key_leads` has `property`, `interest_type`, and `interest`; it has no dedicated `request_type` discriminator.
- Manual creation maps `command.interestType` and `command.interest` directly to `interest_type` / `interest`.
- External ingress maps provider `interest_type` / `interest` directly and persists them unchanged.
- Existing integrations use `interest_type` for specific enquiry facets such as `price`, not for buyer-versus-seller direction.
- Lead read models expose these existing fields to agent and manager views.

**Conclusion:** do not repurpose `interest_type` as `purchase` / `sale`. It already carries a narrower enquiry-topic meaning and is populated by external providers. Doing so would conflate request direction with the client's specific question and break attribution/analytics compatibility.

**Recommended representation:** add a distinct nullable/controlled `request_type` field with approved first-release values `purchase` and `sale`; keep `interest_type` and `interest` intact as secondary enquiry details. Investment remains an intent/subtype under `purchase`, captured in a separate optional intent field or a controlled subcategory only after the data contract is agreed. Do not overload `interest_type` for investment either.

**Ingress compatibility:** existing webhook payloads that do not provide a trustworthy request type must remain `request_type = NULL / unresolved` (or an explicitly named `unknown` state if the owner chooses a non-null model). Never infer purchase/sale from `interest_type='price'`, a property code, free text, or campaign metadata. New manual records should require a selected request type once the new UI/API contract is approved. Historical rows must not be backfilled by guesswork.

Before implementation, inventory actual distinct `interest_type` values and counts in a guarded disposable PostgreSQL copy; this has not been run because PostgreSQL acceptance remains unexecuted. Review provider form contracts and Local Admin rendering before choosing null versus `unknown`, request-type validation and investment-intent representation.

No schema, source, API, UI, permissions or data were changed as part of this inventory.


## 17. Request data contract (DESIGN ONLY)

The first-release business request scope is owner-approved: `purchase` (new-build and secondary-market buyer requests) and `sale` (owner-side sale requests); investment acquisition is a purchase intent; rental workflows are deferred.

The separate request-data contract draft proposes:
- a new nullable `request_type` discriminator with only `purchase` / `sale` values;
- preservation of existing `interest_type` and `interest` as enquiry topic/free-text fields (for example `interest_type='price'`);
- optional `purchase_purpose` for own-use/investment, subject to exact vocabulary approval;
- sparse, type-validated `request_details`;
- unresolved NULL for legacy or unverified provider records; no inference/backfill from free text, UTM, property code or legacy interest fields;
- manual create requires explicit type in the future contract; legacy webhooks may omit it and remain unresolved;
- additive nullable migration only after data/provider inventory and owner approval.

The current Local Admin manual form incorrectly uses free-text “Тип интереса” with purchase/sale/rent examples; future UI should separate “Тип заявки” from “Тема обращения”. No code/schema/API/UI/data changes have been made. See `KEY_OS_LEAD_REQUEST_DATA_CONTRACT_DRAFT_2026-12-13.md`.

**Status:** DATA CONTRACT DRAFT / NOT APPROVED FOR IMPLEMENTATION. No tests, PostgreSQL, CI, browser or runtime acceptance. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 18. Business-scope correction — buyer requests only (2026-12-13)

Owner clarified the agency works with developers. The CRM first-release request domain is buyer purchase enquiries only. Owner-side sale requests, seller-owned property, secondary-market workflows and seller mandates are outside the agency model and must not be included. This supersedes any earlier lifecycle/data-contract wording implying owner-side sale or secondary-market purchase. Investment remains a purchase purpose. The four lifecycle dimensions above remain valid for buyer leads. No lifecycle implementation is authorized by this clarification.


## Current-main scope and implementation reconciliation — 2026-12-24

This contract preserves the owner-approved four-dimension lifecycle model, but it does not authorize or establish its implementation. The later owner clarification in §18 is controlling for first-release business scope: buyer purchase enquiries working with developer-owned supply only. Any earlier mention of owner-side sale, seller intake, seller-owned property, secondary-market workflows or rental as an in-scope request type is superseded. Investment remains a purchase purpose; rental remains unresolved / manager review and must not be silently relabelled as purchase.

The detailed request-data proposal in §17 is design-only and its purchase/sale vocabulary is superseded by §18. Do not implement sale request types, infer historical request types, backfill from free text or alter the existing interest fields on the strength of the older paragraph. Any future request-type field/UI/API requires a fresh, explicit owner-approved contract consistent with buyer-only scope.

Current-main status: the four lifecycle dimensions and proposed transition semantics remain a business contract, not a mounted lifecycle workflow. Current implementation catalog and current-main source wiring do not establish lead qualification/loss/archive mutation routes or an accepted lifecycle transition graph. Operational status, qualification, commercial outcome and archive must remain distinct; no automatic archive, inferred lost/won state or lifecycle side effect is authorized by this document. Static documentation reconciliation only; no source, schema, API, UI, permission, test, database or deployment change was made.


## Owner decision addendum D-LC-01 — minimal qualification command (APPROVED 2026-12-26)

This addendum supersedes earlier statements in this draft that qualification writes and permissions were awaiting owner approval. Approval is limited to the following command contract; it does not approve the operational-status transition graph, archive lifecycle, commercial outcome, financial-readiness scoring, or a fixed disqualification-reason taxonomy.

- Qualification is independent of operational work status and commercial/deal outcome.
- The only qualification values are `pending`, `qualified`, and `disqualified`.
- `pending` means no qualification decision has been recorded. `qualified` records that the agent considers the enquiry suitable under the agency's current service scope. `disqualified` records that it is unsuitable and requires a non-empty written reason.
- An active assigned agent may update only their currently assigned lead. A manager may review and correct qualification for any lead in the agency. No admin/operations permission is added.
- The disqualification reason is cleared when qualification changes to `pending` or `qualified`. No enumerated reason keys are approved; the command accepts bounded free text.
- The command must not change `key_leads.status`, assignee, tasks, next action, or deal state.
- The write locks the lead row, rechecks active actor and current assignment/role, updates the existing `qualification_status` and `disqualification_reason` columns, and inserts before/after `lead.qualification_changed` audit state in the same transaction. Repeating an already-current state is a no-op and does not create another audit event.
- The browser form is available to agents and managers. The Event Core route is `PATCH /api/crm/leads/:leadId/qualification`; the Local Admin BFF allowlist forwards only that exact route with the normal session and CSRF protections.

**Implementation and verification boundary:** this approved slice uses existing schema fields and adds no migration or duplicate aggregate. Unit, HTTP, BFF, browser and PostgreSQL acceptance tests are being run on PR #219. The broad legacy source-tree suite remains a separate release gate; this feature is not production-ready until its current-head checks pass and the remaining release gates are addressed.



## Current candidate-source correction — 2026-12-26 (G406)

The source statements in §§2 and 10 that manual lead creation accepts caller-selected operational statuses are superseded for the current candidate branch:

- `manual-lead-repository.mjs` now hard-codes `status='new'` in the INSERT and does not accept a caller-selected initial status.
- The active qualification command is implemented under owner-approved addendum D-LC-01. It updates only `qualification_status` and `disqualification_reason`, with audit; it does not mutate operational status.
- Current `crm-http.mjs` has the qualification route but no operational `/status` transition route. Current `crm-repository.mjs` has the qualification command but no operational status-transition command.
- Therefore the operational transition graph, close/reopen permissions, operational close reason and open-task disposition remain the actual owner-decision blockers. Do not treat the manual-create status bypass as a current defect or add a generic status PATCH.

Source provenance: candidate `manual-lead-repository.mjs` blob `863fefc862b0a926919299962454628369f49088`; `crm-repository.mjs` blob `428f720ff03a1802c9ffc479b5e30eddc6f7c31f`; `crm-http.mjs` blob `0890a8f81d213a9eabf46e5600395a30a35aa6d6`.

Problem-specific skills/donor review and the candidate decision package are recorded in `docs/development/KEY_OS_LEAD_STATUS_TRANSITION_SKILLS_DONOR_RESEARCH_2026-12-26.md`. This is a source reconciliation and research note only: no operational transition policy was approved and no source, schema, API, UI, permission, test or migration was changed.


## 13. Owner approval — operational lead work-status transitions (2026-12-26)

**APPROVED FOR FIRST-AGENCY IMPLEMENTATION.** The owner explicitly approved the transition package in the project conversation on 2026-12-26. This approval supersedes the earlier "DESIGN ONLY", "NOT OWNER-APPROVED" and implementation-gated wording in §§9, 11 and 12 for the operational work-status command only. It does not approve qualification changes, archive/restore, commercial outcomes or any unrelated lifecycle behavior.

Approved graph:

```text
new -> in_progress -> closed
          ^             |
          +-------------+
          manager-only reopen
```

Approved rules:
- `new -> in_progress`: assigned active agent for own lead; manager within agency scope, including an unassigned lead.
- `in_progress -> closed`: assigned active agent for own lead or manager within agency scope. A non-empty operational close reason is mandatory. The API stores this as required free text (trimmed, bounded); no controlled taxonomy is invented in this implementation.
- `closed -> in_progress`: manager only, with a non-empty mandatory reopen reason.
- Agent cannot reopen a closed lead. Direct `new -> closed`, other backward/sideways transitions, and unknown states are rejected.
- Closing is blocked while any linked task remains `open`. The command does not cancel, reassign, hide or otherwise mutate tasks.
- Operational status remains independent from `qualification_status` and deal commercial outcome (`won/lost`). No qualification, deal, assignment, next-action or task mutation is an implicit side effect.
- Existing `status='qualified'` rows are preserved as legacy read-compatible values. No bulk rewrite or inference into `qualification_status`; the new transition command does not create new `qualified` status values.
- Agent scope is rechecked against current assignment under the lead row lock; manager scope and active principal are revalidated server-side. Admin/operations have no implied permission.
- Each successful change writes before/after audit in the same PostgreSQL transaction. Audit failure rolls back the status update. Identical state requests are no-ops; stale expected lifecycle versions conflict.

Implementation decisions:
- Use a dedicated monotonic `lifecycle_version`; do not reuse `assignment_version`.
- Use a dedicated status-transition command and named actions; do not overload lead-details PATCH or task status.
- Use one atomic PostgreSQL command. No workflow engine, Temporal, XState or new dependency.
- Route: `PATCH /api/crm/leads/:leadId/status`; closed payload allowlist: `status`, `reason`, `expectedLifecycleVersion`. A `requestId` is generated by the trusted server boundary and is not caller-controlled.
- Action grants: `lead.status.start`, `lead.status.close`, `lead.status.reopen`, each resource-scoped to the lead. Repository repeats the definitive scope check under lock.
- No migration rewrites historical lead statuses. Migration only adds the lifecycle version column with a safe default for existing rows.

Acceptance requirements:
- Allowed and denied transition matrix; own-lead vs other-agent vs manager agency scope; inactive actor denial; admin denial.
- Missing/oversized reason, malformed body, unknown status, direct close, agent reopen and invalid expected version fail closed.
- Open linked task blocks close; completed/cancelled tasks do not; task rows remain unchanged.
- Exact no-op does not add audit or increment version.
- Successful transition increments only lifecycle_version and writes exactly one audit event.
- Stale version conflicts; audit failure rolls back both status and version.
- Qualification, commercial deal state, assignment/version, next action and tasks remain byte-for-byte unchanged.
- PostgreSQL 16 HTTP acceptance exercises the actual mounted runtime, not only mocked repository calls.

**Disposition:** operational status transition graph and task-close policy APPROVED; implementation authorized on the candidate branch. Legacy data rewrite, qualification policy, commercial loss policy, archive/restore and production deployment remain out of scope.

## 14. G408 — candidate implementation checkpoint (2026-12-26)

Section 13 remains the controlling owner-approved policy. The candidate branch now contains the first implementation slice:

- Repository command: `transitionLeadStatus`, using the existing `lifecycle_version` column and `key_lead_status_commands` receipt table from migration 028. `assignment_version` remains untouched.
- Transaction order: acquire actor/request advisory lock; reload and verify active actor/role; lock lead; recheck agent assignment or manager agency scope; check request receipt; verify expected lifecycle version and transition; block close on open linked tasks; update only operational status and lifecycle version; insert before/after audit and idempotency receipt; commit.
- Exact request replay returns its stored result after current actor/scope checks. Reuse of the same request ID with a different payload conflicts. Same-state requests with the current version are recorded as no-op receipts without status update or audit.
- HTTP: `PATCH /api/crm/leads/:id/status`; closed payload allowlist is `status`, optional `reason`, and `expectedLifecycleVersion`. The trusted server boundary supplies `requestId`. Resource-scoped action selection distinguishes start, close and manager-only reopen.
- UI: status controls are available only for supported current states and a valid lifecycle version. The UI does not optimistically change status; stale version and open-task conflicts are surfaced to the user.
- No historical `qualified` status rewrite; no change to qualification, deal outcome, assignment, next action or task state. No new dependency or workflow engine.

Added tests: focused repository transition/idempotency/rollback cases; HTTP payload, CSRF, named-action and role cases; BFF allowlist; UI contract; mounted PostgreSQL 16 HTTP acceptance for allowed/denied transitions, task guard, audit count and dimension isolation.

**Verification boundary:** exact-head CI is pending at this checkpoint. The tests have been added but are not yet claimed as passing. Do not mark the command complete until Fast Feedback, Local Admin UI, Event Core PG16 and migration-runner acceptance are green on the same head. Broad Source Tree remains an independent release gate. PR #219 stays Draft; `main` and production remain untouched.

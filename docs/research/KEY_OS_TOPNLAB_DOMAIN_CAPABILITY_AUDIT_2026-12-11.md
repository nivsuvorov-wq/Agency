# KEY OS — Topnlab Real-Estate Domain Capability Audit
Date: 2026-12-11
Branch reviewed: `feature/key-os-workflow-steps-integrated`
PR: #151
Scope: static schema/repository/tree review plus the separately recorded third-party Topnlab integration research. No Topnlab account, credentials, live API or production data were used. This is not a review of Topnlab proprietary source code.

## Agent ownership
**Owner:** Topnlab Domain Architect.
**Mandate:** model agency workflows and produce evidence-backed requirements/gaps. This agent does not independently create production schemas or runtime features.

## Capability matrix

| Agency capability | KEY OS evidence | Status | What remains to establish |
|---|---|---|---|
| Contacts and inbound leads | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/001_init.sql`; CRM repositories | Implemented foundation | Confirm full lifecycle, dedup/merge and source-of-truth behavior end to end. |
| Lead assignment and reassignment history | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/017_lead_assignment.sql`; `src/lead-assignment-repository.mjs` | Implemented foundation | Confirm manager/team routing policies and operational visibility. |
| Developer → project → property catalogue | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/023_real_estate_catalog.sql`; `src/real-estate-catalog-repository.mjs` | Implemented | This is an owned inventory catalogue, not proof of partner inventory or MLS syndication. |
| Buyer requirements and property shortlist | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/024_buyer_matching.sql`; `src/buyer-matching-repository.mjs` | Implemented foundation | Validate richer requirement taxonomy, matching quality and workflow UX. |
| Confirmed booking linked to canonical inventory | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/011_crm_deals.sql`, `sql/025_canonical_booking_inventory.sql` | Implemented foundation | Confirm cancellation/correction, availability concurrency and downstream handoff policies. |
| Booking/deal progression | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/026_deal_lifecycle.sql`; `src/deal-lifecycle-repository.mjs` | Partial | Append-only lifecycle exists; complete operational workflow, documents, mortgage and registration integrations are not established by this evidence. |
| Tasks, interactions and calendar | `sql/003_crm_interactions_tasks.sql`, `sql/035_crm_calendar_events.sql` | Partial | Generic interactions are not proof of a complete call-center/telephony subsystem. |
| Configurable fields and relations | `sql/020_object_field_metadata.sql`, `sql/021_custom_field_values.sql`, `sql/022_object_relation_metadata.sql`, `sql/023_record_relations.sql` | Implemented foundation | Model stage, deal/business status and archive state as separate dimensions; validate typed constraints and lifecycle ownership. |
| Workflow automation | `sql/031–051`, workflow repositories/contracts | Partial | Durable execution/effect contracts exist, but current worker does not register `crm.workflow.execute.v1`; provider adapters/orchestration are not operational. |
| MLS / publication / syndication | No matching implementation surfaced in reviewed tree/search | Unknown / likely gap | Separate own-listing publication projection from partner inventory and external comparable feeds. Do not reuse the label MLS ambiguously. |
| Partner inventory and external feeds | No matching implementation surfaced in reviewed tree/search | Unknown / likely gap | Define provider/source identity, ownership, freshness, deduplication and conflict rules before schema work. |
| Separate service-request object | No dedicated service-request aggregate surfaced in reviewed tree/search | Unknown / likely gap | Determine whether post-sale/property service requests are in product scope; do not force them into leads or interactions by default. |
| Department hierarchy / team structure | Employee/user foundations exist; no dedicated hierarchy surfaced in reviewed paths | Unknown | Inspect employee directory, role and authorization model before proposing departments, heads or nested teams. |
| Call-center records and provider sync | Generic interaction/voice foundations exist; no dedicated Topnlab-style call-record sync established | Partial / unknown | Distinguish manual interaction notes, provider call records, recordings/transcripts and call analytics. |

## Important domain distinctions

1. **Property inventory is not MLS.** KEY OS has canonical developers/projects/properties and booking references. Topnlab's observed `get-entities-from-mls` naming in a third-party integration appears to describe an agency's own property cards in an MLS publication projection, not a shared cross-agency inventory. Treat these as separate bounded contexts until vendor documentation confirms otherwise.
2. **Lead, service request and call are not interchangeable.** A buyer inquiry, post-sale service request and telephony call have different lifecycle, ownership and reporting semantics.
3. **Stage, business status and archive state are separate dimensions.** Avoid a single overloaded status field for pipeline progress, commercial state and record archival.
4. **Webhook is a signal, not necessarily a full record.** The third-party integration evidence describes fetching current authoritative entity state after receiving an ID/type event, with deduplication and bounded request pacing. Any future connector needs idempotent intake, authoritative fetch, rate-limit handling and fail-closed catalogue refresh.
5. **Unknown is not absent.** The findings marked unknown require a bounded source/path review before being treated as product omissions.

## Recommended Topnlab-agent next task
Produce a short agency workflow map for:
- inbound buyer inquiry → qualification → assignment → requirements → shortlist → showing/interaction → booking → transaction lifecycle;
- own property catalogue → publication/export projection;
- post-sale service request (only if confirmed in product scope);
- provider calls and communication history.
For each step identify actor, aggregate, state transition, audit evidence, automation trigger and reporting need. Do not create tables or code until the workflow map is reviewed by the central KEY OS architect.

## Evidence and limits
- Domain schema/repositories cited above were fetched from the current PR branch.
- The Topnlab integration research document records third-party integration observations, not vendor source code or a live API validation.
- GitHub code search did not surface direct matches for MLS publication, service requests, call-record sync or department hierarchy in the searched terms. Search absence is not proof of nonexistence.
- No tests, Actions, runtime checks, production migrations or provider calls were performed.

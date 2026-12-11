# KEY OS — Agency Workflow Map (Topnlab Domain Workstream)

**Date:** 2026-12-12  
**Status:** Domain design / review required before schema or runtime changes  
**PR:** #151

## Purpose and guardrails

This map translates the prior KEY OS capability audit and public third-party Topnlab integration research into agency operating workflows. It is not a claim that Topnlab's private implementation is known, nor a proposal to clone it.

KEY OS remains the only product authority. Existing CRM aggregates, Event Core, the current background queue, Workflow Execution and Action Effect Ledger are reused. No new schema, queue, event bus or provider integration is authorized by this document.

## 1. Primary workflow: inbound buyer inquiry to transaction

| Step | Primary actor | Aggregate / record | State transition | Audit evidence | Automation trigger | Reporting need |
|---|---|---|---|---|---|---|
| Inquiry captured | Buyer, intake operator, channel adapter | Lead / inquiry | received → identity-resolved → qualified or rejected | source, channel, external ID, payload fingerprint, consent and intake time | lead-created event after canonical lead + audit commit | inbound volume, source mix, duplicate rate, response latency |
| Identity and dedup | Intake operator / matching service | Contact + lead | unlinked → linked to existing contact, or new contact created | match candidates, chosen identity, merge/decision actor | identity-resolution outcome | duplicate contacts, merge rate, unresolved identity |
| Qualification | Agent / qualification team | Lead + buyer requirement | unqualified → qualified / disqualified / nurture | qualification answers, reason codes, requirement version | qualification completed or disqualification event | qualification rate, reasons, time to qualify |
| Assignment | Team manager / routing policy | Lead assignment history | unassigned → assigned → reassigned | from/to agent/team, policy version, actor, reason, timestamp | assigned/reassigned event | SLA by queue/team/agent, workload, reassignment frequency |
| Requirement capture | Assigned agent + buyer | Buyer requirement aggregate | draft → active → amended / withdrawn | typed requirement values, budget/range, geography, rooms, financing/timing, version | requirement-created/updated event | completeness, demand distribution, budget bands |
| Property matching and shortlist | Agent / matching service | Property catalogue + shortlist | candidate → shortlisted → shared → accepted / rejected | matching criteria/version, candidate IDs, agent override and rejection reason | shortlist created/shared; property status changed | match-to-shortlist, shortlist-to-viewing, rejection reasons |
| Viewing / interaction | Agent + buyer | Interaction / appointment | proposed → scheduled → completed / cancelled / no-show | participants, property, time, outcome, notes, consent evidence | viewing scheduled/completed event | viewing conversion, no-show, time-to-viewing |
| Offer / negotiation | Agent + buyer + seller/owner | Offer / negotiation record (scope to validate) | drafted → submitted → countered / accepted / rejected / expired | terms, versions, participants, approvals, timestamps | offer decision event | offer acceptance, negotiation duration, discount |
| Booking | Agent / booking operator | Canonical booking + inventory reference | requested → held/reserved → confirmed / cancelled / expired | inventory lock, reservation terms, actor, timestamps, cancellation reason | booking confirmed/cancelled event | booking conversion, inventory ageing, cancellation rate |
| Transaction lifecycle | Transaction coordinator, agent, buyer, developer/bank/legal parties | Deal lifecycle aggregate | opened → documents/financing/legal milestones → completed / failed / withdrawn | append-only milestones, document checks, responsibility and exception reasons | deal milestone event | cycle time, fall-through rate, milestone SLA, forecast |
| Handover / aftercare | Transaction coordinator / service team | Handover record; optional service request | pending → handed over → closed; service case has its own lifecycle | checklist, keys/documents, unresolved issues, owner and dates | handover complete; service request opened | handover delay, post-sale issue rate, resolution SLA |

### Domain ownership notes

- Lead represents inbound demand and assignment/qualification; it is not the call record or a post-sale service request.
- Contact identity is separate from the inquiry. A contact can have multiple inquiries over time.
- Buyer requirements are versioned demand data; a shortlist is a dated decision set, not merely a mutable property relation.
- Viewing is a scheduled interaction/appointment with a result; generic notes are not a substitute for appointment state.
- Booking is a reservation against canonical inventory and must preserve concurrency/inventory invariants.
- Deal lifecycle is the commercial transaction aggregate. Workflow execution state must never be reused as deal status.
- Offer/negotiation, handover and service-request aggregates are scope questions until existing schema/repository inspection proves whether current foundations are sufficient.

## 2. Own property catalogue to publication/export

| Step | Actor | Aggregate / projection | State transition | Audit evidence | Automation trigger | Reporting need |
|---|---|---|---|---|---|---|
| Property intake | Listing agent / catalogue operator | Owned property catalogue | draft → verified / rejected | ownership/mandate evidence, source, author | property created | inventory intake, verification backlog |
| Data and media validation | Listing agent / moderator | Property + media set | incomplete → publishable / needs correction | field validation, media rights/quality, reviewer | property validated or corrected | completeness, rejection reasons |
| Publication projection build | System / channel manager | Per-channel publication projection | absent → prepared → submitted | mapping version, payload fingerprint, target channel | publishable property changed | eligible inventory, export backlog |
| External publish | Provider adapter / operator | External publication reference | pending → published / rejected / unknown | request/effect identity, provider reference, response/evidence | publication requested | publish success, latency, error rate |
| Update / unpublish | Listing agent / system | Publication projection | published → update pending → published; or unpublish pending → unpublished | before/after projection, reason, provider result | property or publication fields changed | stale listings, update lag, unpublish rate |
| Reconcile | Integration operator / adapter | External publication state | unknown → reconciled published / rejected / not published | authoritative provider evidence and receipt | scheduled/manual reconciliation request | unresolved unknowns, reconciliation age |

**Critical separation:** owned inventory, own-listing publication projection, partner inventory and external comparable feeds are four distinct concepts. The Topnlab endpoint named get-entities-from-mls in third-party documentation appears to expose the agency's own listing cards in a publication projection; it is not evidence of shared cross-agency MLS inventory.

## 3. Post-sale service request — conditional scope

Do not create a service-request aggregate until product scope is confirmed. If included, model it separately from lead, interaction and deal.

| Step | Actor | Aggregate | State transition | Audit evidence | Automation trigger | Reporting need |
|---|---|---|---|---|---|---|
| Request intake | Customer / service operator | Service request | received → classified | request type, property/deal reference, requester | service request created | volume by request type |
| Triage and assignment | Service manager | Service request + assignment history | unassigned → assigned / escalated | priority, SLA, team, reason | assignment / SLA threshold | backlog, response SLA |
| Fulfilment | Service specialist / partner | Service request | accepted → in progress → waiting / resolved | work log, partner evidence, customer communication | status change / dependency resolved | resolution time, reopen rate |
| Closure | Customer / service manager | Service request | resolved → confirmed closed / reopened | confirmation, closure reason, actor | closure/reopen event | CSAT, repeat issues, unresolved ageing |

**Decision required:** whether KEY OS includes mortgage/legal/after-sale service cases in its first agency product release, or whether those are external systems linked to the transaction.

## 4. Provider calls and communication history

| Step | Actor | Aggregate / record | State transition | Audit evidence | Automation trigger | Reporting need |
|---|---|---|---|---|---|---|
| Call event received | Telephony provider / webhook receiver | Provider call event receipt | received → authenticated → deduplicated | provider, external call ID, signature result, received time | call webhook received | webhook health, duplicate rate |
| Call record normalized | Integration adapter | Call record linked to contact/lead/property | unlinked → linked / unresolved | direction, caller/callee, timestamps, answer state, external references | call record created | missed/answered calls, source attribution |
| Recording/transcript availability | Provider / authorized operator | Recording/transcript reference | unavailable → available / expired / restricted | consent, retention class, access log, provider reference | recording ready | recording coverage, retention compliance |
| Timeline projection | CRM user / system | Communication timeline item | recorded → visible / corrected | link to call, contact, lead, task, owner | communication recorded | activity volume and response time |
| Follow-up | Agent / workflow | Task or appointment linked to lead | proposed → assigned → completed | task outcome and source call reference | missed call / call outcome rule | callback SLA, call-to-meeting conversion |

**Separation:** a provider call event is not the canonical business interaction itself. Keep provider receipt, normalized call record, human note, task, recording and audit event distinct but linked. Do not copy recordings/transcripts into general audit payloads.

## 5. Cross-cutting lifecycle dimensions

Do not overload one status column. Keep these dimensions independent:

1. Pipeline stage — where an inquiry sits in the sales process.
2. Business/deal status — commercial outcome such as active, deferred, denied, completed.
3. Archive state — whether the record is active, archived or restored.
4. Assignment state — who/team owns the next action.
5. Workflow execution state — technical progress of one automation execution.
6. External sync/publication state — provider-specific delivery and reconciliation.

Each dimension needs its own transition policy, actor/audit evidence and reporting semantics.

## 6. Existing KEY OS capability mapping

| Workflow capability | Current evidence from capability audit | Domain decision |
|---|---|---|
| Contacts / leads / assignment | Implemented foundation | Reuse; verify dedup and full lifecycle before extending |
| Property catalogue | Implemented | Reuse as owned inventory only |
| Buyer requirements / shortlist | Implemented foundation | Reuse; validate versioning and viewing conversion |
| Booking / inventory | Implemented foundation | Reuse; protect inventory concurrency and cancellation semantics |
| Deal lifecycle | Partial | Map milestones and missing transaction workspace before new tables |
| Interactions / tasks / calendar | Partial | Reuse generic activity primitives, but preserve appointment and call distinctions |
| Workflow runtime | Partial / not operational | Reliability work remains priority; do not make domain workflows depend on unimplemented handlers |
| Publication / syndication | Unknown / likely gap | Separate projection and provider integration design; no schema yet |
| Service requests | Unknown / likely gap | Product-scope decision first |
| Call provider sync | Partial / unknown | Define provider inbox and normalized call record only after provider scope and consent/retention review |

## 7. Open decisions before implementation

1. Is the first release focused only on residential buyer-side new-build sales, or also resale/rent and seller-side listings?
2. Are offer/negotiation and transaction documents first-class KEY OS workflows or linked external systems?
3. Is post-sale service case management in scope?
4. Which publication channels are mandatory, and are partner inventory/comparable feeds separate providers?
5. Which telephony provider and call/recording data are in scope, and what are consent/retention requirements?
6. What agency hierarchy and commission attribution are required for first release?
7. Which reporting metrics must be operational dashboards versus saved/ad-hoc reports?

These are product scope decisions, not blockers to current reliability work. Until answered, record capabilities as unknown/partial and do not add schema based on assumptions.

## 8. Recommended implementation sequence after review

1. Complete workflow execution reliability gates: handler ownership, lease/revision refresh, supported condition semantics, safe terminal outcomes.
2. Validate one end-to-end buyer inquiry flow against existing lead, assignment, requirements, shortlist, interaction, booking and deal repositories.
3. Close the largest proven gap in that flow before adding optional modules.
4. Design publication projection and provider integration as a separate bounded context with inbox/outbox, durable effects and reconciliation.
5. Decide service request and telephony scope only after operational requirements, provider and data-retention rules are confirmed.

## Evidence limitations

- Existing KEY OS capability statuses come from the 2026-12-11 static capability audit, not a full end-to-end product acceptance review.
- Topnlab domain observations come from third-party public integration code and copied API documentation, not a live vendor account or private source.
- A missing search result is classified unknown/likely gap, not proven absence.
- No production schema, code, tests, Actions, live provider calls or deployment were changed as part of this domain map.


## 12. Owner clarification and showing-process audit (2026-12-12)

The owner confirmed the high-level funnel as `Заявка → Квалификация (КЭВ + финансовый контекст внутри) → Встреча/показ → Бронирование → Сделка`. Qualification is one process; КЭВ is not a separate CRM stage/entity; showing is the key funnel stage.

Static source audit confirms that the current implementation already has the right reusable primitives: `key_calendar_events` for scheduled appointments, `key_interactions` for actual communication/outcome, and `key_tasks` for the agreed follow-up. Do not create a parallel showing aggregate/calendar. Current gaps: event `completed` does not prove buyer attendance or actual showing; no explicit no-show outcome; staff attendee response is not buyer confirmation; interactions are not directly linked to calendar events; meeting analytics count logged interactions rather than held showings and booking conversion.

See `docs/research/KEY_OS_SHOWING_PROCESS_AND_EXISTING_PRIMITIVES_AUDIT_2026-12-12.md` for the detailed source audit, candidate operational lifecycle, result vocabulary and implementation gates. Proposed next step is a read-only audit of existing record relations/catalog references for ЖК/property attribution, then owner review of showing result semantics. No schema/API/UI change is authorized.

## 13. Showing cardinality and operating contract (2026-12-12)

A showing is one client appointment in the existing calendar. It can cover multiple residential projects and multiple units; one event is counted once even if several apartments are presented. A project-only visit is supported; an apartment's parent project is derived from the canonical property record. Do not create a separate showing aggregate or one event per apartment.

The appointment's calendar status does not establish client attendance. Internal attendee acceptance is staff participation only. Actual attendance must be an explicit outcome; cancelled and rescheduled appointments retain history. Post-showing feedback belongs in the existing interaction history, and the agreed next step belongs in the existing task model. Booking is a separate milestone tied to the selected canonical property/project.

The preferred implementation candidate is a typed event-to-inventory association table with real foreign keys, plus a nullable event reference on the outcome interaction. These are design proposals, not approved schema changes. The detailed contract and implementation gates are in `docs/research/KEY_OS_SHOWING_MINIMAL_DOMAIN_CONTRACT_2026-12-12.md`.

## 14. Owner decision — developer legal handoff boundary (2026-12-11)

KEY OS is operated by one internal agency. The developer's own legal structure owns legal document preparation, legal review, contract execution process and registration. KEY OS owns the agency's commercial transaction record and operational visibility only.

For the deal journey:
- Keep existing canonical lifecycle states: booking_confirmed → documents_preparation → mortgage_approval / contract_preparation → contract_signed → registration → completed.
- contract_signed is the commercial won milestone, confirmed by an authorized manager from a trusted developer status, notification or communication. It is not a legal opinion or a page-by-page review.
- signed_at is required; an agency-held contract copy is optional. If retained, it must use the existing private attachment pipeline and security gates.
- Track agency-side document handoff with lifecycle notes, responsible employee and timestamps where the existing record/history supports it. The developer's processing and registration statuses are external facts recorded by the agency.
- Existing task primitives are not a generic checklist engine: standard task creation is coupled atomically to an interaction and assigns the task to the acting agent; task status mutation is agent/assignee-scoped. Reuse these tasks for agent follow-up only. Do not bend them into a manager-owned legal/document approval queue or change their authorization model for this use case.
- Do not create a legal-document workspace, mandatory per-file manager review, legal approval queue, duplicate document store or a second lifecycle aggregate.
- Do not collect/retain passports, bank statements, income proofs or other sensitive documents solely because the developer's legal team needs them. Retention needs an explicit agency purpose, access and retention policy.

A granular document-by-document checklist is not yet authorized as a new data model. First verify whether the existing task/interaction primitives can represent the agency's actual handoff work without weakening their ownership/authorization rules. If a concrete recurring gap remains, specify it before adding schema or UI. No generic workflow expansion is justified by this handoff requirement.
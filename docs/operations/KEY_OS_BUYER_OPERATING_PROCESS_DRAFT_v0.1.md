# KEY OS — buyer operating process (draft v0.1)

**Status:** PROCESS DESIGN / OWNER-APPROVED RULES INCLUDED / NOT AN APPROVED REGULATION / PUBLIC — INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Date:** 2026-10-31  
**Scope:** buyer lead lifecycle from first inbound request through transaction completion.  
**Purpose:** define a simple, repeatable operating process before automating it in KEY OS.

> This document records owner-confirmed business rules separately from proposed operating design. It does not approve a production runtime, database migration, external integration, or release.

## 1. Operating principles

1. Each lead has one current responsible agent. One buyer/contact may have multiple leads or deals handled by different agents.
2. The manager owns the unassigned intake queue and manually assigns new requests.
3. The manager controls reassignment. A reassignment must preserve the complete contact, activity, task and document history.
4. The buyer should not have to repeat information already recorded.
5. Every meaningful client interaction ends with a recorded outcome and a clear next step, or an explicit reason why no next step exists.
6. Keep the initial workflow operationally simple. Do not introduce automatic lead distribution, AI qualification or complex scoring before the basic process and data discipline work.
7. A lead is not the same thing as a contact. One person may have more than one request over time; contact identity and request history must remain distinct.

## 2. Owner-confirmed operating rules

The following rules were explicitly confirmed in project discussion:

| Area | Confirmed rule |
|---|---|
| Lead sources | Yandex Direct, developer residential-complex landing pages, CIAN, Avito Real Estate |
| Inbound capture | Requests from these channels are intended to enter KEY OS directly. Integration availability is not yet verified or implemented. |
| Initial distribution | Manager manually assigns every new request from the shared unassigned queue. |
| Lead ownership | Each lead has one current responsible agent. A single contact may have multiple leads/deals served by different agents. |
| Reassignment | Manager-controlled; previous activity and history must remain intact; reason is mandatory. Manager chooses the recipient of each open task individually. |
| First response | Agent makes the first contact attempt within 5 minutes after the request is registered in CRM during working hours. |
| No-answer rule | Three unanswered outbound phone calls on three distinct local calendar days end active handling and move the lead into the non-terminal inactive exchange; the commercial outcome remains open. |
| Inactive-lead exchange | Manager-only queue. The manager manually assigns each exchange lead to a selected active agent. Agents cannot browse or self-claim exchange leads. |
| History | Do not delete the contact or its history when closing active handling or moving it to the exchange. |
| Out-of-hours requests | Process at the beginning of the next working period. Exact working hours are not yet defined. |

**Interpretation of the latest correction:** the no-answer threshold is three calls on three distinct days, not four calls. The earlier suggestion of an additional same-day call after two hours is not included in this v0.1 rule because it conflicts with the later explicit clarification. Do not implement both schedules simultaneously.

## 3. Buyer journey — operating stages

The journey below is the proposed working structure for the business process. It is not a claim that these stages already exist in the running application.

| Stage | Purpose | Agent's minimum work | CRM record / exit condition |
|---|---|---|---|
| 1. New request | Capture the request without losing source or context | Review incoming request; manager assigns an agent | Lead exists, source and received time recorded, owner assigned |
| 2. First contact | Establish contact and confirm that the request is genuine/current | Call; if unanswered, follow the three-distinct-days rule; if answered, introduce the service and agree next step | Call activity and outcome; next task or no-answer sequence |
| 3. Needs discovery | Understand the buyer's actual task before proposing properties | Clarify purpose, household/use case, location preferences, property type, budget/financing constraints, timing, decision participants and must-have/nice-to-have criteria as relevant | Structured buyer requirements linked to the lead; qualification outcome and next step |
| 4. Search and shortlist | Produce a relevant, explainable shortlist | Search current offers; verify material facts and availability; compare fit, compromises and risks | Shortlist linked to the lead; source and verification timestamp for material property facts |
| 5. Presentation / viewing | Help the buyer evaluate options | Present alternatives honestly; arrange developer sales-office visit, viewing or remote presentation; record feedback | Presentation/viewing activity, buyer feedback, updated requirements and next task |
| 6. Decision support | Resolve open questions without pressure | Clarify objections, compare alternatives, check facts with developer, record unresolved issues and agreed actions | Objections/questions and outcomes; decision state and next task |
| 7. Reservation | Coordinate reservation accurately | Verify unit/offer terms and reservation conditions with the developer; explain deadlines, payments and consequences from confirmed documents | Reservation record/status, unit/offer reference, terms source, deadline and responsible agent |
| 8. Transaction | Coordinate the path to signing and payment | Track required documents, developer/bank/notary actions as applicable; communicate blockers and deadlines | Transaction milestones, responsible parties, dates, document checklist and exceptions |
| 9. Completion and aftercare | Close the operational loop and preserve service continuity | Confirm transaction completion; explain next known steps; request feedback/referral only appropriately; set any agreed aftercare task | Completed outcome, actual agency remuneration when confirmed, feedback and aftercare task if needed |

### Stage transition rule

A lead must not move to the next stage merely because time passed or an agent sent a message. The transition requires a recorded outcome that demonstrates the stage's purpose was achieved. If the buyer pauses, declines, goes silent or changes requirements, record the reason and select the corresponding next action/status rather than forcing forward movement.

## 4. New lead intake and assignment

### 4.1 Intake

Expected source channels:
- Yandex Direct;
- developer residential-complex landing pages;
- CIAN;
- Avito Real Estate.

Target behavior:
1. Integration receives a provider event.
2. KEY OS validates the provider/source and required fields.
3. The request is created in the unassigned queue with original source, external identifier, received timestamp and submitted request details.
4. Duplicate delivery of the same provider event does not create a second lead.
5. The manager sees the new request in the shared queue.

If an integration is unavailable or fails, the event must be visible as failed/retryable; silent loss is not acceptable. Manual fallback can be specified per channel when the actual integration method is selected.

### 4.2 Manager assignment

1. Manager reviews the new request and assigns an active agent manually.
2. Assignment records actor, previous owner (if any), new owner, timestamp and reason/source.
3. The agent receives the lead in their working queue.
4. The assignment event is visible in lead history.
5. Only the manager can reassign an already-owned active lead.

Assignment must be atomic: two managers/actions must not silently overwrite each other. A stale concurrent assignment should return a conflict and require refresh.

## 5. First contact and no-answer handling

### 5.1 First response

- Target: first call attempt within 5 minutes of CRM receipt during working hours.
- The clock starts from the CRM registration timestamp, not the time an agent first opens the record.
- For out-of-hours intake, the attempt is due at the beginning of the next working period.
- The exact work calendar and holiday handling remain to be configured.

### 5.2 No answer

For each distinct calendar day:
1. Agent places a call.
2. Agent records the attempt time and outcome.
3. If there is no answer, the next attempt is scheduled for the next distinct day.
4. After three unanswered calls on three different days, active handling ends.

After the third unsuccessful attempt:
- Lead status becomes **Не удалось связаться**.
- Lead is removed from the agent's active-work queue.
- Lead enters the **Биржа неактивных лидов**.
- Contact, source, requirements, assignment history, activities and tasks remain stored.
- The manager reviews the manager-only exchange and manually assigns the lead to a selected active agent through the canonical assignment command.
- The assignment creates a new immutable assignment-history entry; prior ownership, calls, activities, tasks and contact history remain intact. Agents have no exchange browse or self-claim action.

If the buyer responds later, the lead returns to active handling with its history intact. The new owner records the renewed contact and next step.

**Important:** a call attempt is not equivalent to a message. The three-attempt threshold counts calls. Any additional message/email is recorded as a separate activity and does not silently replace a call.

## 6. Minimum information to capture

Collect information in the natural conversation; do not force the buyer through a long form unless a later channel or use case justifies it.

### Contact
- Name / preferred form of address, if provided.
- Phone and other voluntarily provided contact channels.
- Preferred communication channel/time, if stated.
- Consent and communication restrictions where required by the selected channel and applicable law.

### Lead / buyer request
- Original source and campaign/provider identifiers where available.
- Date/time received.
- Responsible agent and assignment history.
- Request text as submitted.
- Purchase purpose and intended use.
- Preferred location / residential complexes, if any.
- Property type and key requirements.
- Budget range and financing method/status, if volunteered or relevant.
- Desired timing and urgency.
- Decision participants and constraints, if relevant.
- Current stage/status, last outcome and next action.

Do not infer budget, readiness, family composition, financing approval or urgency. Unknown values remain unknown until confirmed.

## 7. CRM functional requirements derived from the process

These are requirements for the future canonical CRM contract, not a statement that they are implemented in the current candidate.

| Capability | Minimum requirement |
|---|---|
| Intake queue | Manager can view unassigned new leads and sort by received time |
| Source attribution | Preserve source and provider event identity |
| Idempotency | Duplicate provider delivery does not create duplicate lead |
| Assignment | Manager assigns manually; assignment history is append-only |
| Ownership | One active responsible agent per lead |
| Reassignment | Manager-only operation; history preserved |
| SLA visibility | Received time, first-attempt time and overdue indicator are available |
| Activities | Record call/message/meeting with direction, time, outcome and actor |
| Follow-up | Every open lead has a next action or an explicit no-next-action reason |
| No-answer counter | Count distinct calendar days with unanswered call attempts; do not count multiple calls on one day as separate days |
| Inactive exchange | Manager-only queue; agents cannot browse or self-claim |
| Exchange routing | Manager manually assigns a selected active agent through the canonical assignment command; no first-agent-claim-wins behavior |
| Reactivation | Buyer response can reactivate a lead without losing prior history |
| Audit | Assignment, reassignment, stage/status changes and exchange claims are auditable |
| History | Contact, lead, activities and assignment history survive status changes and reassignment |

## 8. Basic management view

The first management view should answer only operational questions:

1. How many requests arrived, by source and date?
2. How many remain unassigned?
3. Which new requests have not received a first call within the 5-minute target during working hours?
4. Which leads are active with each agent?
5. Which leads have no next task?
6. How many leads are in each journey stage?
7. How many became unreachable and entered the inactive exchange?
8. How many inactive leads were claimed and reactivated?
9. What were the recorded outcomes: qualified, not a fit, paused, unreachable, reserved, completed, lost?
10. Where do leads stop progressing, and for what recorded reasons?

Do not set conversion targets or agent quotas without observed baseline data. First make event definitions and data capture consistent.

## 9. Exceptions and control rules

- **Wrong or invalid contact:** record the reason; do not count it as an unanswered call.
- **Buyer asks not to be contacted:** stop outbound attempts and apply a distinct do-not-contact outcome; do not send the lead to the exchange for another agent to call.
- **Buyer says request is no longer relevant:** close with the explicit reason; do not label it unreachable.
- **Duplicate request from the same person:** preserve one contact and link the separate request/lead where appropriate; do not merge automatically when identity is uncertain.
- **Agent is deactivated or leaves the agency:** manager follows the audited transfer process; all history remains.
- **Buyer changes requirements:** update the requirement snapshot/history and continue under the same responsible agent unless manager decides otherwise.
- **Developer offer changes or is unavailable:** verify again, explain the change and update the shortlist; do not present stale terms as current.
- **Integration delivery fails:** expose failure and retry state; do not silently discard the request.

## 10. Data model alignment

The process maps conceptually to the canonical entities already proposed in the repository:

- contacts — person/contact identity;
- leads — one buyer request and its lifecycle;
- lead_assignments — immutable assignment/claim/reassignment history;
- activities — calls, messages, meetings and their outcomes;
- tasks — next actions and due dates;
- audit_events — significant user/system changes;
- external_events — provider delivery, idempotency and retry state;
- developments / properties — verified residential complexes, units and offers.

Do not add these fields to one overloaded JSON metadata object. Keep operational state, activity history, provider delivery state and audit history distinct.

## 11. Implementation sequence

### Slice A — process and manual operating discipline
- Finalize the stage/status dictionary and outcome reasons.
- Define the minimal buyer requirement fields.
- Define the working calendar for the 5-minute response target.
- Write agent and manager checklists.
- Validate the process with synthetic examples.

### Slice B — basic CRM workflow
- New/unassigned queue.
- Manager assignment and history.
- Agent lead view.
- Activities and next task.
- Three-distinct-days no-answer handling.
- Inactive-lead exchange and atomic claim.
- Basic management counters.

### Slice C — integrations and deeper automation
- Connect sources one at a time after provider contracts and failure/retry behavior are verified.
- Add source/campaign reporting after attribution data is reliable.
- Add automation only where the manual process is stable.
- Add AI assistance only after the underlying fields and event history are consistently captured.

## 12. Open implementation details (not blockers for this process draft)

- Exact work calendar, weekends and holidays for the 5-minute target.
- Whether the buyer receives a text message after an unanswered call, and its approved wording.
- Exact stage/status enum names and allowed transitions in the canonical API.
- Inactive-exchange visibility and routing are no longer open: the queue is manager-only; agents cannot browse or self-claim; the manager manually assigns a selected active agent. No capacity algorithm or automatic distributor is implied.
- The manager's exchange preview remains bounded by manager read scope and named actions. Do not expose contact data, private notes or full history beyond that authorized scope. There is no agent pre-claim preview.
- Provider-specific webhook/API contracts and manual fallback procedures.
- Legal review of consent, personal-data processing, retention and communication restrictions before real client data is used.

These details should be resolved during implementation design, not by expanding the current workflow into a large questionnaire.


## 10. Additional owner-approved operating rules (2026-10-31)

These decisions are authoritative and replace earlier unresolved recommendations in this process draft:

- **Shared contact, restricted visibility:** the contact is a shared identity record linked to its leads. An employee can read contact details only if at least one linked lead is assigned to that employee. A lead assignment does not expose other agents' leads or their private activity/task records.
- **Multiple agents for one client:** allowed where they work on different leads or deals. Do not assign one universal owner to the contact.
- **Task access:** both the task assignee and the current responsible agent of the linked lead can see the task. A task can be delegated to another agent; task visibility alone does not grant unrestricted access to the lead or contact.
- **Open tasks during lead reassignment:** the manager must choose the recipient of each open task individually. The CRM must show the open tasks and require an explicit decision per task; do not silently transfer all tasks or leave ambiguous ownership. Record each choice and audit it.
- **Assignment reason:** required for reassignment, optional for initial assignment.
- **Same-agent reassignment request:** no-op; no duplicate history or audit event.
- **Phone/email collision:** warn and send for manual review. Never automatically merge contacts. Any merge is a separate manual, audited action.

The detailed access predicates, allowed task recipients, manager task capabilities and manual merge procedure must be specified before implementation. These are design gates, not permission to expose contact/task data broadly.


## 13. Developer-led buyer scope and commission handoff (2026-12-13)

Owner clarified that the agency works with developers. This process is therefore limited to buyer purchase requests for developer inventory. Seller/owner-side requests, seller-owned property, secondary-market workflow and owner publication are excluded. The complete process from inbound request to actual commission receipt is now specified in `KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md`.

Key alignment: pre-booking activity remains on the lead; one CRM deal is created at confirmed booking; booking is not `won`; `won` is the signed-contract milestone; expected commission, confirmed commission basis, actual receipt and agent payout are separate facts. The developer's booking confirmation does not require a separate link or uploaded document. Financial commission basis still requires verified partner terms/evidence. No implementation is authorized by this process note.
\n\n## Superseding owner decision — inbound lead distribution — 2026-12-30\n\nThe earlier proposal to avoid automatic lead distribution is superseded for newly accepted signed provider-webhook leads. The owner approved deterministic equal-turn round-robin across active agent accounts, with manager-controlled manual reassignment. This is not AI scoring, workload/capacity weighting, source weighting, property weighting or a performance ranking. No task, SLA or notification is created by assignment. The merged implementation currently applies only to signed_provider_webhook intake. Whether manager-created/manual lead intake should also receive automatic assignment remains OPEN pending explicit owner scope. See Release Control MVP-06; implementation merged in PR #479 (merge commit `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f`). Public provider ingress remains disabled; product readiness is unchanged.\n
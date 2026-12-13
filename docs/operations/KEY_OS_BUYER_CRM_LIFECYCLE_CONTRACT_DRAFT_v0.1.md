# KEY OS — buyer CRM lifecycle contract (draft v0.1)

**Status:** DESIGN DRAFT / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Depends on:** `KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md`, canonical data model draft v0.1, architecture decision register.  
**Purpose:** translate the buyer operating process into an API-neutral lifecycle contract. This document is not an approved database migration or runtime implementation.

## 1. Contract boundaries

This draft defines:
- the difference between lifecycle status and journey stage;
- allowed status/stage transitions and required outcomes;
- assignment, reassignment and inactive-exchange claim behavior;
- call-attempt semantics for the three-distinct-days rule;
- minimum command/API behavior and acceptance scenarios.

It does not select the canonical backend, identity provider, production schema or runtime. Those architecture decisions remain open. It does not authorize real customer data, deployment or migrations.

## 2. Separate lifecycle status from journey stage

A single status field must not represent both "where the buyer is in the journey" and "whether the lead is currently being worked".

### 2.1 Lifecycle status

| Status key | Meaning | Active agent queue? | Exchange? | Terminal? |
|---|---|---:|---:|---:|
| `unassigned` | New request is waiting for manager assignment | No | No | No |
| `active` | Assigned and being actively handled | Yes | No | No |
| `paused` | Buyer asked to pause or agreed to resume later | No, except due follow-up | No | No |
| `inactive_exchange` | Three unanswered calls on three distinct local calendar days | No | Yes | No |
| `closed` | Request ended without a completed transaction | No | No | Yes |
| `completed` | Transaction reached the agency's confirmed completion milestone | No | No | Yes |

Do not create separate lifecycle statuses for every call outcome. Call outcomes belong to activities; the lifecycle status changes only when the lead's operational state changes.

### 2.2 Journey stage

| Stage key | Label | Purpose |
|---|---|---|
| `new` | Новая заявка | Capture source, request and received time |
| `first_contact` | Первый контакт | Record first outbound attempt and its outcome |
| `qualification` | Выявление потребности | Establish two-way contact and structure buyer requirements |
| `property_selection` | Подбор объектов | Verify current offers and prepare a relevant shortlist |
| `presentation` | Презентация / просмотр | Present suitable alternatives, arrange/conduct viewings and record feedback |
| `decision` | Поддержка решения | Resolve questions, compare options and record buyer decision |
| `booking` | Бронирование | Record confirmed reservation against the canonical deal/property |
| `contract` | Договор | Coordinate contract preparation and signing; signed contract triggers commercial won |

Stage is a business-progress marker, not a forecast or a conversion score. A lead may remain at the same stage for multiple activities. Moving stage requires an evidenced outcome, not merely elapsed time or a sent message.

### 2.3 Close reason

When status becomes `closed`, a structured reason is mandatory:

- `not_relevant` — request is no longer relevant;
- `not_a_fit` — service/property request is outside the agency's scope;
- `do_not_contact` — buyer explicitly prohibited further contact;
- `invalid_contact` — contact details are invalid;
- `duplicate_request` — duplicate lead was linked to a canonical contact/lead;
- `buyer_declined` — buyer explicitly declined further work;
- `other` — requires a short explanation.

`unreachable` is not a close reason: it maps to `inactive_exchange`, so another agent may take over. A buyer's do-not-contact request must never be routed to the exchange.

## 3. Initial status and stage

- A newly accepted inbound request is created in the unassigned work queue with `stage=new`. Manager assignment changes ownership/work state, not the sales stage. The first recorded outbound attempt advances the stage to `first_contact`.
- Manager assignment changes work state/owner only; the sales stage remains `new` until the first outbound attempt is recorded.
- The initial source, original provider payload reference, received timestamp and submitted request text are preserved.
- A request with an invalid or prohibited contact is not silently discarded; it is recorded with an explicit outcome and handled under the applicable close reason.

## 4. Allowed lifecycle transitions

| From | To | Actor / trigger | Required data |
|---|---|---|---|
| `unassigned` | `active` | Manager assigns an active agent | New assignee, actor and timestamp; reason optional |
| `active` | `paused` | Responsible agent records buyer-requested/agreed pause | Pause reason and next review/follow-up date, if agreed |
| `paused` | `active` | Responsible agent resumes, or manager reassigns and resumes | Resume reason and next action |
| `active` | `inactive_exchange` | System evaluates the third unanswered call on a third distinct local calendar day | Three qualifying call activities; transition event |
| `inactive_exchange` | `active` | Any eligible agent successfully claims the lead | New assignee and exchange-claim event |
| `active` | `closed` | Responsible agent or manager, subject to final permission policy | Mandatory close reason; explanation for `other` |
| `paused` | `closed` | Responsible agent or manager, subject to final permission policy | Mandatory close reason |
| `active` | `completed` | Authorized user confirms completion milestone | Completion date and evidence/reference |
| `completed` | `active` | Manager-approved correction/reopen only | Reopen reason and audit event |
| `closed` | `active` | Manager-approved reopen only | Reopen reason and audit event |

No direct transition from `unassigned` to `inactive_exchange` or `completed`. No transition from `inactive_exchange` to `closed` just because no agent has claimed it. No automatic reopen of a closed lead from an inbound provider duplicate.

The transition table is proposed. Final permission to close/reopen and the exact completion milestone remain open policy decisions.

## 5. Stage transition rules

1. `new → first_contact`: first outbound attempt is recorded with its outcome; manager assignment alone does not advance the stage.
2. `first_contact → qualification`: two-way contact is established and the buyer agrees to discuss the request; a missed call does not qualify.
3. `qualification → property_selection`: sufficient structured requirements and qualification outcome are recorded to begin a meaningful search. Unknown values remain unknown; do not invent a budget or urgency.
4. `property_selection → presentation`: at least one option has been verified against current available source information and selected for actual presentation/viewing.
5. `presentation → decision`: buyer feedback on presented options is recorded.
6. `decision → booking`: buyer explicitly chooses an option and requests reservation; a canonical booking/deal record is created when reservation is confirmed.
7. `booking → contract`: the contract preparation/signing process is underway and its responsible parties and milestones are recorded.

The former `aftercare` stage is removed from the buyer sales funnel. Post-signature aftercare belongs to a separate post-sale service process. Signing the contract sets commercial outcome to `won`; booking alone does not.

Backward movement is allowed when facts change (for example, a selected unit becomes unavailable or requirements change), but it requires a reason and audit event. Stage may remain unchanged while status changes to `paused` or `inactive_exchange`.

## 6. Call-attempt rule: three distinct days

### 6.1 Qualifying attempt

A qualifying attempt is an outbound phone activity with:
- channel `phone`;
- direction `outbound`;
- outcome `no_answer`;
- an actual occurrence timestamp;
- the actor who made the call.

Messages, emails, internal notes, inbound missed calls and invalid-number outcomes do not count as an unanswered outbound call.

### 6.2 Distinct-day calculation

- Count distinct local calendar dates containing at least one qualifying unanswered outbound call.
- Multiple calls on the same local date count as one day.
- The three dates must be distinct.
- The date is evaluated in the agency's configured timezone. Recommended agency timezone for the Voronezh operation: `Europe/Moscow`; this is a configuration recommendation, not an already-set system value.
- The first-attempt target is 5 minutes from CRM receipt during the configured working calendar. The exact working hours and holiday calendar remain open configuration.
- No second call two hours later is part of this rule. The owner clarified: three calls on three different days.

### 6.3 Sequence and state change

- Day 1: first outbound call attempt within the 5-minute target during working hours.
- Day 2: second outbound call attempt.
- Day 3: third outbound call attempt.
- If all three are unanswered, the system changes status to `inactive_exchange` and exposes the lead in the exchange.

The next-day follow-up task must use the configured agency calendar/timezone. Do not silently interpret "next day" as 24 hours later.

### 6.4 Transactional behavior

When recording an unanswered call:
1. Save the activity.
2. Recalculate qualifying distinct dates for that lead using the agency's timezone.
3. If the threshold has reached three and the lead is still `active`, atomically change status to `inactive_exchange`, clear current assignee, append an assignment-release/history event if required by the canonical model, and write an audit event.
4. Commit the activity and status change together.
5. If audit or state update fails, roll back the whole command.

The system must not count the same activity twice on retry. Activity creation needs an idempotency key scoped to actor/command or provider event.

## 7. Assignment and inactive-lead exchange

### 7.1 Manager assignment

- New requests appear in a shared `unassigned` queue visible to the manager.
- Manager manually assigns an active agent.
- Assignment and audit history are appended; current assignee is updated in the same transaction.
- Agents do not see unassigned requests.
- An agent cannot change the current assignee through ordinary lead update.

### 7.2 Manager reassignment

- Only manager-controlled reassignment is allowed for an owned active lead.
- The previous and new assignee, actor and timestamp are retained; a reason is mandatory for reassignment.
- Reassignment never deletes or rewrites contact, lead, activity or task history.
- Concurrent stale reassignment must fail with a conflict rather than overwrite the latest owner.

### 7.3 Exchange claim

- Every eligible active agent can see leads with `status=inactive_exchange`.
- **Pre-claim data scope is OPEN.** The fact that an agent may see/claim an exchange item does not yet authorize access to the full contact record, phone/email, private notes or complete activity/task history before a successful claim.
- **Security recommendation, NOT APPROVED:** show only the minimum queue preview needed to assess a claim; keep contact details and full history unavailable until the claim commits and the lead is assigned to that agent. Confirm the exact preview fields and exception policy before implementation.
- Claim is an explicit command, not a generic update to `assigned_to`.
- The first successful claim wins. The claim transaction locks/conditionally updates the lead only if it remains in `inactive_exchange` and unassigned.
- Manager-directed assignment from exchange sets the approved work state/owner and appends assignment-history/audit; it preserves the existing sales stage. Assignment alone never resets or advances stage.
- A second concurrent claim receives a conflict/already-claimed result and must refresh.
- After successful claim, the full interaction and task history may be read only within the approved employee access scope; contact/task policy must be checked separately and must not be inferred from lead visibility.
- No workload-based automatic capacity scoring is introduced in this increment. Agents self-assess whether they are free before claiming; if a formal availability flag is later needed, specify it separately.

## 8. Minimum domain fields and records

The canonical model draft already separates contacts, leads, assignments, activities, tasks, audit events and external events. Preserve that separation.

### Lead (minimum additions/contract fields)
- `id`, `contact_id`;
- `source`, provider/source identifiers and original request snapshot/reference;
- `status`, `stage`, optional `close_reason`;
- `current_assignee_user_id` (or the final canonical equivalent);
- `received_at`, `created_at`, `updated_at`, `version`;
- optional `completed_at`, `paused_until`.

### Assignment history
- lead;
- previous assignee and new assignee;
- actor user;
- event type: `manager_assign`, `manager_reassign`, `exchange_claim`, `release_to_exchange`;
- reason, timestamp, request/idempotency identifier.

### Activity
- lead/contact;
- actor user;
- channel, direction, outcome;
- occurred_at and created_at;
- safe notes (no unnecessary sensitive data);
- idempotency key.

### Task
- lead;
- title, due_at, status, created_by, created_at, updated_at;
- `assignee_user_id`: employee responsible for execution; may differ from the lead's current responsible agent.
- task visibility predicate: `task.assignee_user_id = actor.user_id OR linked_lead.current_assignee_user_id = actor.user_id`.
- on lead reassignment, manager selects an eligible recipient separately for every open task; persist each selection and audit it. Do not bulk-transfer automatically.

### Audit event
- actor, event type, entity type/id, timestamp, request id and allowlisted before/after fields;
- do not copy full contact details, full notes, audio or tokens into audit payloads.

## 9. Command/API contract (names illustrative, not existing routes)

Use explicit business commands rather than generic unrestricted PATCH operations.

| Command | Authorized actor | Preconditions | Atomic result |
|---|---|---|---|
| `createInboundLead` | Trusted provider ingress / authorized manager fallback | Valid provider mapping, idempotency key, required contact/request fields | Contact link or conflict review, lead in the unassigned work queue at `stage=new`, external event recorded |
| `assignLead` | Manager | Lead unassigned; target is active agent user in same agency | Current owner + immutable assignment event + audit |
| `reassignLead` | Manager | Lead active; expected version/current owner matches | New owner + history + audit |
| `recordActivity` | Responsible agent / manager with scope | Actor can access lead; valid channel/outcome | Activity; optionally next task; no-answer evaluation; audit for sensitive transition |
| `assignExchangeLead` | Active manager | Lead still in exchange; target is an active agent; no current owner | Atomic manager-directed ownership + status active + history + audit |
| `changeLeadStage` | Responsible agent / manager | Transition allowed; evidence/required data supplied | Stage + version + audit |
| `pauseLead` | Responsible agent / manager | Active lead; pause reason | Paused status + next follow-up if agreed + audit |
| `closeLead` | Permission to be finalized | Allowed current status; close reason mandatory | Closed status + reason + audit |
| `completeLead` | Permission to be finalized | Transaction completion evidence | Completed status/date + audit |

Suggested error outcomes:
- `401 unauthorized`;
- `403 forbidden`;
- `404 not_found` for inaccessible or missing resources (avoid IDOR disclosure);
- `409 conflict` for stale version, concurrent claim or invalid current-state transition;
- `422 validation_error` for missing reason/required transition data;
- `503 dependency_unavailable` for a provider or persistence dependency outage, with retryable ingress state where applicable.

These names are proposed contract vocabulary, not a claim that routes or handlers already exist.

## 10. Minimum role behavior for the first slice

| Action | Manager | Agent |
|---|---:|---:|
| View unassigned queue | Yes | No |
| Assign a new lead | Yes | No |
| View all leads in the agency | Yes | No |
| View own assigned leads | Yes | Yes |
| View another agent's active lead | Yes | No |
| Reassign an owned lead | Yes | No |
| View manager exchange queue | Yes | No |
| Assign an exchange lead | Yes, to a selected active agent | No |
| Record activity on own lead | Separate explicit permission; not implied by read | Yes, on assigned lead |
| Change stage on own lead | Separate explicit permission; not implied by read | Yes, within transition rules |
| Change another agent's lead | Reassign only under manager permission; other lifecycle mutations require separate permission | No |
| Read agency-wide audit | Pending role policy | No by default |

This is a proposed minimum policy aligned with the role/record-scope matrix. Manager-wide read access and manager-controlled assignment/reassignment do not imply permission to create activities, change stages, close/reopen, or otherwise mutate another employee's lead. If a manager also performs agent work, that dual-role/explicit capability must be defined separately. Backend authorization is mandatory; hiding controls in the UI is insufficient.

## 11. Basic manager and agent work queues

### Manager
- New/unassigned requests ordered by received_at.
- First-call SLA overdue during working hours.
- Active leads grouped by responsible agent and stage.
- Leads with no next task.
- Leads in inactive exchange and claim history.
- Paused leads with a due follow-up.
- Closed/completed counts and recorded reasons.

### Agent
- My active leads, ordered by next task due / received time.
- My overdue and due-today tasks.
- Inactive exchange with explicit claim action.
- Recently claimed leads.
- No access to another agent's active leads or unassigned queue.

No conversion quotas or performance targets are prescribed before baseline data exists.

## 12. Acceptance scenarios before implementation

1. New lead from a provider is stored once despite duplicate event delivery.
2. New lead enters the manager's unassigned work queue at `stage=new` and is visible to manager, not agents.
3. Manager assignment records the responsible agent and work-state change, appends history/audit, and leaves the sales stage at `new` until first outbound attempt.
4. Agent A cannot view or mutate agent B's active lead by list, search, task, dashboard or direct ID.
5. Agent cannot change assignee through generic update payload.
6. One unanswered call on each of three distinct local dates moves the lead to the exchange.
7. Three unanswered calls on one date count as one distinct day and do not move the lead to the exchange.
8. A message, inbound missed call or invalid phone does not count toward the three-call threshold.
9. A buyer do-not-contact request closes with `do_not_contact` and never enters exchange.
10. A concurrent pair of exchange claims results in exactly one winner and one conflict.
11. A manager reassignment preserves every prior activity/task and records previous/new owner.
12. An audit-write failure rolls back the associated sensitive state transition.
13. A retried activity command does not duplicate the call or increment the distinct-day count twice.
14. A buyer response after an exchange claim resumes active work without losing prior history.
15. Stage cannot advance without the defined exit evidence; a justified backward transition is audited.
16. A lead cannot be marked completed without the configured completion milestone/evidence.
17. Before an exchange claim commits, an eligible agent sees only the approved preview fields; contact details, private notes and full activity/task history are not exposed by guessed IDs or alternate list/search routes.
18. A non-claiming agent cannot access the exchange lead's contact details or full interaction/task history through that exchange lead, including by guessed direct IDs; any separate access through another assigned lead follows the owner-approved shared-contact rule and task-visibility predicate. Successful claim changes the agent's lead scope only after the transaction commits.
19. Task visibility, cross-agent delegation and per-task handoff on lead reassignment are owner-decided. They remain unimplemented until the task authorization and handoff transaction are designed and tested; do not implement a bulk automatic transfer.

## 13. Open decisions and implementation gates

The following implementation decisions remain unresolved; owner-approved business rules are recorded in section 13 and must not be re-opened as undecided:

- D-01: canonical backend/domain-write owner.
- D-02: one agency and one legal entity; owner-decided, no multi-tenant model.
- D-03/D-04: trusted identity/session authority and principal contract.
- D-05: final role/permission matrix, including manager/admin and close/reopen.
- Exchange preview: exact fields visible before claim, and whether any contact identifiers are exposed (OPEN; security recommendation is minimum preview/no contact PII before claim).
- D-06: canonical assignment history contract and current assignee reference.
- D-07: task assignee, task visibility and per-task handoff are owner-decided; implementation and authorization details remain open.
- D-08: collision response is owner-decided (warning + manual review; manual merge only); detailed canonical identity, review queue and merge procedure remain open.
- D-09/D-10: activity/external-event/audit retention and immutable audit controls.
- Agency timezone and exact working calendar for SLA calculations.
- Final definition of transaction completion for `completed`.
- Provider-specific ingress contract and manual fallback behavior.

Safe next technical work: turn this contract into synthetic fixtures and acceptance scenarios, compare the existing Local Admin draft and Event Core candidate field-by-field, and produce a gap report. Do not create or apply production migrations, wire the CRM HTTP handler, or use real customer data until the architecture and security gates are resolved.


## 13. Owner-approved access and task decisions (2026-10-31)

The following rules were explicitly approved by the owner and supersede any earlier OPEN/recommendation wording in this draft:

1. **Shared contact identity, lead-scoped access:** one canonical contact may be linked to multiple leads. An employee may read the shared contact only when they are the responsible agent for at least one lead linked to that contact. A contact does not become globally visible merely because another employee has access. Manager-wide lead read does not by itself grant contact-detail access.
2. **Multiple agents per client:** permitted across distinct leads and deals. Do not enforce one agent per contact. Each lead has its own current responsible agent and access boundary.
3. **Task visibility:** a task is visible to its assignee and the current responsible agent of its linked lead. This is the approved OR rule, not the earlier candidate predicates requiring both conditions. Manager task access remains a separate permission and is not inferred from manager lead read.
4. **Task delegation:** task assignee may differ from lead owner. The task assignee receives task access; full lead/contact context remains subject to the assigned-lead contact policy and must not be granted implicitly by task visibility.
5. **Reassignment task handling:** on lead reassignment, the manager decides the recipient of each open task individually. No silent automatic transfer, no implicit retention as the sole task owner, and no blanket transfer of every open task. Record the manager's decision and audit it. Exact allowed recipient set and behavior for a task left with its existing assignee must be enforced consistently with the visibility rule.
6. **Assignment reason:** mandatory on reassignment; optional on first assignment.
7. **Same-agent assignment:** explicit no-op. Return current state without new assignment-history or audit records. Idempotency receipt behavior remains governed by the separate command contract.
8. **Duplicate phone/email:** matching normalized phone or email produces a warning/review candidate, never an automatic merge or destructive deduplication. Merge is a separate explicit manual operation with audit and relationship checks.

Implementation remains blocked by canonical backend/identity decisions and by the exact manager task permissions, task-recipient constraints, merge workflow and exchange-preview field policy. These decisions do not authorize runtime changes or production data operations.


## 13. Exchange preview privacy addendum (2026-12-09)

The exact pre-claim preview remains OPEN and is not authorized for runtime exposure. The lifecycle architecture proposal now contains a concrete candidate allowlist and route-level privacy boundary in section 13 of KEY_OS_LEAD_LIFECYCLE_PROPOSAL_2026-12-09.md.

Interim rule remains deny-by-default for agent preview until owner approval. Candidate fields are limited to normalized categorical property/transaction type, coarse location and budget bands, broad purchase horizon, safe journey stage, relative lead age and qualifying unanswered-day count. Every field is optional and must be omitted when unstructured, invalid or potentially identifying in combination.

Never expose client identity/contact channels, exact location or budget, free-text request/notes, attachments, provider payloads, activity/task/timeline/deal/audit history or prior assignment history before claim. Do not rely on frontend field hiding. Direct-ID, list, search, count, cursor, nested-resource and alternate endpoints must enforce the same pre-claim denial.

Successful claim changes ownership only through the atomic Event Core command. Thereafter normal scoped repositories apply; contact visibility still follows the separate approved shared-contact rule. This addendum does not approve AUTH-14, the field allowlist, eligibility, rate limits or task handoff behavior.


### 14. Частичное решение владельца по budget/location bands (2026-12-09)

Утверждено только следующее ограничение pre-claim preview: бюджет — исключительно широкими диапазонами; расположение — исключительно укрупнённой территорией. Точные суммы, адреса, координаты и конкретные ЖК/объекты не показываются. Если сочетание диапазонов с другими атрибутами может идентифицировать клиента, соответствующие поля скрываются (fail-closed).

Это не является утверждением полного preview allowlist или AUTH-14. Остальные поля, категории территории, критерий подавления редких комбинаций, source/channel, rate limits, claim caps и task handoff остаются открытыми; runtime preview/claim не разрешены.


### 14.1. Предлагаемый минимальный состав карточки MVP (2026-12-09)

На рассмотрение владельца вынесен сокращённый allowlist: opaque exchange_ref; нормализованные property_category и transaction_type; coarse location_area; широкий budget_band; rooms_band; purchase_horizon; грубая корзина received_age; unanswered_days_count. Все информационные поля необязательны и выводятся только из структурированных нормализованных данных. Journey stage, source/channel, PII, свободный текст, заметки, файлы и история взаимодействий/задач/сделок исключены.

Это предложение не утверждает allowlist и не открывает preview. Необходимы отдельное подтверждение состава и решения по порогу подавления редких комбинаций, rate limits, claim caps и task handoff.


### 14.2. Решение владельца: manager-only exchange assignment (2026-12-09)

Утверждено: все заявки из биржи распределяет руководитель вручную. Агент не видит очередь для самостоятельного выбора и не может забрать заявку себе. Self-claim endpoint/permission/UI не создаются. Руководитель назначает заявку конкретному активному агенту; assignment, ownership update и audit должны фиксироваться атомарно с проверкой версии/idempotency и отсутствия другого ответственного.

Автоматическое распределение и capacity/AI scoring не входят в первый контур. Ограничения на количество self-claims не требуются, поскольку self-claim отсутствует. Отдельно предстоит определить сортировку manager queue и рабочие критерии ручного распределения. Это решение не открывает агентский preview и не закрывает AUTH-14.


### 14.3. Superseding assignment rule — manager-only (2026-12-09)

This owner decision supersedes any earlier draft rows or prose that describe agent self-claim, agent access to the inactive-exchange queue, or first-agent-claim-wins behavior. The current rule is: manager-only queue access and manager-only manual assignment to a selected active agent. No agent claim permission, claim endpoint, or agent queue UI is permitted. Assignment must be atomic, versioned, idempotent and audited.

## 15. Stage vocabulary alignment note (2026-12-12)

The stage keys in §2.2 and §5 have been aligned to the canonical proposal in `KEY_OS_LEAD_LIFECYCLE_PROPOSAL_2026-12-09.md`: new, first_contact, qualification, property_selection, presentation, decision, booking, contract.

This alignment is a design proposal, not owner approval of the exact stage enum or transition graph. The conceptual separation of lifecycle dimensions is owner-approved; the stage dictionary remains PROPOSED under D-INT-06. Do not implement or migrate from this draft alone.

The former aftercare stage is intentionally outside the sales funnel. Post-sale service work must not turn a signed-contract win back into an active sales lead.


**Supersession note:** older exchange-claim language in this draft is superseded by the explicit manager-only exchange-allocation decision in the lifecycle proposal §13.9. Agents do not self-claim. Assignment preserves the existing sales stage.


## 12. Qualification dimension — design addendum (WP-0.4bw)

See `KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md`.

Qualification is independent from lifecycle status and journey stage. Proposed states reuse the existing `qualification_status` field: `pending`, `qualified`, `disqualified`. A lead can remain active/pending while discovery continues; a qualified lead may later pause or close; closing a qualified lead does not rewrite its qualification history. An unanswered lead remains pending and follows the three-distinct-days inactive-exchange rule.

The existing close-reason taxonomy in §2.3 remains the lead-close taxonomy. Disqualification reasons are a separate proposed controlled set; invalid contact, duplicate request, do-not-contact and unreachable must not be used as disqualification reasons. Deal loss is a separate deal-level outcome, not a lead close or qualification state.

This addendum is a design clarification only. Qualification mutation command, controlled reason keys, evidence requirements, requalification authority, audit store and UI are not approved or implemented. Do not treat the existence of read fields as a working write lifecycle.


## 16. Manager dispatch and workload design addendum (WP-0.4bx)

See `KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md`.

The manager workspace composes canonical unassigned leads, existing SLA preview, current assignments, open tasks, next actions and manager-only inactive exchange. It does not create another queue, scheduler or SLA engine. Initial assignment and inactive-exchange routing remain manual manager decisions to a selected active agent. The exchange is not agent-visible and has no self-claim action.

Workload is descriptive counts by current assignment and as-of cutoff, not a capacity score or automatic recommendation. Current owner is not historical owner. Reassignment continues to require a reason and explicit per-open-task recipient choices using the existing versioned/idempotent command.

The first-response 5-minute target is not calculable until the agency working calendar and qualifying activity policy are configured. Missing policy/evidence must show unknown, not a false pass/breach. Design only; no runtime approval.

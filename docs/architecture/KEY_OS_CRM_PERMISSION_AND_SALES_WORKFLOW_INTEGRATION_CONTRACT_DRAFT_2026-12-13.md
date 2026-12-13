# KEY OS — CRM permission and sales-workflow integration contract

**Status:** STATIC AUDIT / ARCHITECTURE DRAFT / OWNER REVIEW REQUIRED / INTERNAL_ONLY.  
**Date:** 2026-12-13.  
**Repository:** `nivsuvorov-wq/Agency`.  
**Source baseline:** active continuation branch `feature/key-os-phase2-won-milestone-ui`. PR #151 and PR #152 are historical stacked development checkpoints; their snapshots must not be substituted for the current branch. The current branch HEAD was not pinned in this document.  
**Purpose:** preserve the current route, action-permission and record-scope findings before any write-route expansion. This document changes no runtime permission and authorizes no code, schema, migration, test, CI or deployment action.

## 1. Executive conclusion

KEY OS already has substantial Event Core implementations for the agency sales path. The current critical gaps are primarily integration and authorization-contract gaps, not a reason to create new CRM domains.

The architecture has four independent gates:

1. **Trusted principal:** active employee and role derived from server-owned authentication/session state.
2. **Named action capability:** the role may attempt this class of operation.
3. **Record and field scope:** the principal may access this exact lead, task, showing, deal, attachment or catalogue record.
4. **Transport boundary:** Local Admin BFF explicitly permits the exact HTTP method/path and mutation integrity checks pass.

All applicable gates must pass. A UI control, a BFF route, a role check or a repository function alone is not sufficient proof of an authorized end-to-end capability.

**Critical correction to earlier branch-specific summaries:** the active branch already includes BFF routes for attendance, showing feedback, deal lifecycle and developer document-register operations. Do not repeat the older claim that all of these are missing. Conversely, buyer-matching writes, shortlist writes, catalogue writes, booking creation, attachment review and attachment deletion still have BFF gaps in the current static snapshot.

## 2. Non-negotiable authorization invariants

- Event Core remains the only CRM domain/API/persistence owner. Local Admin is the authenticated client/BFF, not a second business-rule or write owner.
- Role capability and resource scope remain separate. A manager role does not automatically grant all CRM data access.
- The owner-approved manager capability `lead.read.agency` means agency-wide **lead** visibility, including unassigned leads. It does not imply contact-detail access, general task access, private interaction history, lead timeline, showing feedback, unrestricted export or attachment access.
- Agent lead access remains limited to leads currently assigned to that agent.
- Task visibility remains the approved `task assignee OR current responsible agent of the linked lead` rule. Visibility does not imply mutation or unrestricted linked-record access. Manager-wide task access is not granted by manager lead visibility.
- Contact access follows the separately approved shared-contact rule: an agent can read the shared contact when at least one linked lead is assigned to that agent; this does not expose other agents' leads or histories.
- Admin and operations remain denied from routine CRM access unless a separate capability and resource scope are explicitly approved.
- Missing, unknown or ambiguous policy fails closed.
- The browser never supplies authoritative actor ID, role, owner, assignee or permission.
- Sensitive writes retain request-integrity protection, transaction-level scope validation, idempotency where defined, optimistic concurrency where defined, and append-only audit.
- Do not widen BFF allowlists to compensate for a missing Event Core permission contract. Do not move business authorization into BFF.

## 3. Source-level authorization model

### 3.1 Trusted principal and named actions

Source: `apps/event-core/server/src/authz.mjs`.

The first-slice policy explicitly includes:
- lead read assigned / agency;
- manager lead create, create-from-existing-contact, details update, assign and reassign;
- agent interaction + follow-up;
- calendar create/update/complete/cancel and manager assignment;
- attendance record for agent/manager and attendance correction for manager;
- agent no-show recontact task;
- agent task complete/cancel;
- manager signed-contract confirmation;
- manager finance actions.

The policy does **not** currently enumerate named actions for Buyer Matching, shortlist mutation, catalogue mutation, attachment upload/review/delete or every document-register command. Several of those Event Core handlers instead combine request-integrity verification with repository role/resource checks.

This is a policy-consistency gap to resolve explicitly. It is not, by itself, evidence of an externally reachable authorization bypass: Event Core's actual network exposure and production topology are not established by this static audit.

### 3.2 Repository-level scope observed

| Domain | Source-level rule observed | Boundary / caveat |
|---|---|---|
| Leads | Agent: currently assigned lead; manager: agency-wide lead read | Manager lead read is not a blanket CRM read permission |
| Assignment | Manager command; active-agent recipient validation; expected versions, request idempotency and audit | Reassignment reason and task handoff rules remain part of the command contract |
| Buyer requirements / shortlist | Active agent or manager; SQL lead scope: agent's assigned lead, manager agency scope | Mutations exist in Event Core; BFF does not currently pass the write methods |
| Catalogue | Agent/manager reads; manager-only create/update/archive commands | BFF currently exposes reads only |
| Calendar / attendance | Agent scope tied to lead/event participation and responsible agent; manager has agency-level calendar authority; correction is manager-only with reason | Correction is blocked after downstream interactions, active event tasks or property feedback exist |
| Property feedback | Responsible agent only; showing must be completed, held and past its end time; property must be linked to the event | Feedback history is versioned; correction requires a reason. Manager read is not implemented |
| Lead timeline | Agent-only repository; SQL filters to the agent's currently assigned lead | Manager timeline read is not implemented and is not implied by `lead.read.agency` |
| Booking creation | Manager-only; booking agent must equal the lead's current responsible agent | Booking is recorded after developer confirmation; KEY OS does not reserve inventory on the developer's behalf |
| Deal lifecycle | Agent: deal whose lead is currently assigned to them; manager: agency deals | `contract_signed` requires manager action authorization and `signedAt`; evidence attachment is optional if supplied |
| Attachments | Parent scope: manager or assigned agent for read; write path requires manager; review is manager-only | Current UI intent to offer agent uploads conflicts with repository manager-only write gate |
| Tasks | Existing approved assignee/lead-owner visibility predicate | Does not grant manager-wide task access or generic task editing |

### 3.3 Showing integrity rules to preserve

- The calendar event is the canonical showing record; do not create a second showing registry.
- Event completion and attendance are separate facts. `completed` does not mean `held`.
- Attendance values are `held`, `buyer_no_show`, `other_not_held`.
- Manager attendance correction requires a reason and is rejected after dependent interaction, active event task or property feedback has been recorded.
- Buyer-no-show recontact is an event-linked task in the existing task aggregate, owned by the event-time responsible agent. Do not create a fake interaction or a second task system.
- Property feedback is recorded per shown property, with version history and correction reason.
- Existing appointment-date analytics and lead-received cohort analytics have different denominators; do not merge them into one funnel.

## 4. Current Event Core → BFF route coverage

The following is a static comparison of `crm-http.mjs` and `event-core-auth-proxy.mjs` on the active branch. “BFF missing” means the Local Admin proxy allowlist does not currently forward that method/path. It does not mean the Event Core repository is absent.

| Capability | Event Core source | BFF allowlist | Status |
|---|---|---|---|
| Lead create/read/details/assignment/timeline | Present | Main GET/POST/PATCH paths present | Partial; timeline repository is agent-only |
| Buyer requirement read | GET present | GET present | Available at source level |
| Buyer requirement save | PUT present with mutation integrity + repository scope | PUT absent | **BFF write gap** |
| Buyer matching suggestions | GET present | GET present | Available at source level |
| Shortlist add/update | POST/PATCH present with mutation integrity + repository scope | POST/PATCH absent | **BFF write gap** |
| Catalogue read | GET present | GET present | Available at source level |
| Catalogue create/update | POST/PATCH present; manager role enforced in handler/repository | POST/PATCH absent | **BFF write gap** |
| Calendar create/update/respond | POST/PATCH/response present | Present | Source-level route coverage |
| Attendance record/correct | POST present; named actions and repository checks | POST present | Source-level route coverage |
| Property feedback read/write | GET/POST present; agent-only responsible-agent scope | GET/POST present | Source-level route coverage; manager read absent by design/current policy |
| No-show recontact task | POST present | POST present | Source-level route coverage |
| Booking creation | `POST /api/crm/leads/:leadId/deals` present; manager-only; booking agent must be current lead owner | POST path absent | **BFF write gap** |
| Deal lifecycle read/write | GET/POST present | GET/POST present | Source-level route coverage |
| Deal document register | Items GET/POST, transitions POST and attachment-link POST present | Present | Source-level route coverage |
| Attachment list/upload intent/complete/download | GET/POST routes present | Present | Repository write currently manager-only; agent upload UI is inconsistent |
| Attachment review | Manager-only POST present | POST absent | **BFF gap** |
| Attachment delete | Manager-only delete command present, retention guards for signed-contract and commission evidence | DELETE absent | **BFF gap** |
| Saved views | Event Core CRUD/default commands exist | Current BFF exposes GET only | **BFF write gap** |
| Task status | PATCH status present | PATCH status present | Source-level route coverage |

Route coverage is not end-to-end acceptance. The active branch's UI payloads, CSRF/Origin behavior, permissions, refresh behavior and database constraints still require acceptance after the owner-authorized test window.

## 5. Decisions already approved versus decisions still open

### 5.1 Preserve existing approved rules

- Single agency / single legal entity; no multi-tenant SaaS scope.
- Event Core is canonical CRM backend and persistence owner.
- Agent reads currently assigned leads; manager reads agency leads, including unassigned leads.
- Manager manually assigns/reassigns leads; target must be an active agent.
- Task visibility is assignee OR current linked-lead owner; manager task access is separate.
- Agent interaction + follow-up is an atomic command on an assigned lead; the follow-up task is assigned to the actor.
- Task completion/cancellation is limited to the current task assignee and the approved open → terminal transition.
- Manager confirms developer-reported contract signing as the commercial `won` milestone; a retained contract attachment is optional, not a legal review prerequisite.
- Developer legal team owns legal document preparation and registration; KEY OS records agency-side handoff and progress.

### 5.2 Owner decisions required before expanding permissions

1. **Manager timeline:** whether managers may read the agency-wide lead timeline, which event types/notes are visible, and whether private interaction notes need field-level restriction. Do not infer this from agency-wide lead read.
2. **Manager showing feedback:** whether managers may read property feedback across the agency. If approved, keep correction/write rights separate; current feedback repository is agent-only.
3. **Buyer Matching and catalogue action policy:** either add explicit named actions and role mappings or formally document role+scope enforcement as the approved equivalent. Do not add BFF writes until this is settled.
4. **Attachment upload:** decide whether agents may upload to their own lead/deal records. Current repository write path is manager-only even though the UI/route surface suggests agent upload. Any agent grant must be scoped to the parent record, limited to allowed file classes and audited.
5. **Attachment review/delete:** decide if manager-only review/delete is the intended policy, define who can delete non-evidence files, and preserve retention guards for signed-contract and commission evidence.
6. **Saved-view writes:** preserve personal ownership and manager-only shared/team defaults; align the BFF methods with the existing repository rules rather than inventing new policy.

These are decision items, not implicit approvals. The draft matrix `KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md` and the owner-approved first-slice addendum remain authoritative for previously decided capabilities.

## 6. Ordered implementation backlog

No code change is authorized by this document. Once the relevant policy decisions and test window are approved, work in this order:

### WP-AUTH-CRM-01 — lock the route/action/scope matrix
- For every UI mutation, record exact UI call, BFF path+method, Event Core handler, named action, repository scope, payload validation, request-integrity check, idempotency/version rule and audit event.
- Mark each operation as: already wired, BFF gap, action-policy gap, repository-scope gap, UI mismatch or policy decision required.
- Add positive and negative test cases before changing allowlists.

**Exit:** no unexplained write path and no route opened solely because a UI control exists.

### WP-CRM-02 — restore the complete buyer-to-property journey
- Buyer requirement save (PUT).
- Shortlist add/update (POST/PATCH).
- Catalogue create/update (POST/PATCH), manager-only.
- Booking create (POST on lead), manager-only and tied to the current lead owner.
- Keep existing canonical buyer requirement, shortlist, catalogue, property and deal records. No duplicate entities.

**Exit:** an authorized agent can maintain requirements and shortlist for their own lead; manager can maintain catalogue and record developer-confirmed booking for the responsible agent; all operations have audit, idempotency/concurrency and negative scope tests.

### WP-CRM-03 — reconcile attachment permissions and transport
- Resolve agent-vs-manager upload policy.
- Add BFF review/delete methods only after approval.
- Keep content validation, malware scan, private storage, clean-state gate, scoped download and retention protections.
- Never expose quarantined content or allow deleting evidence required by a signed deal or commission basis.

**Exit:** UI, BFF, Event Core and repository enforce one consistent upload/review/delete contract.

### WP-CRM-04 — management visibility without permission creep
- Decide manager timeline and feedback read scope explicitly.
- If approved, implement read-only agency scope first; keep correction/write permissions separate.
- Do not grant contact details, tasks, private notes, exports or arbitrary record mutation by implication.

**Exit:** manager dashboard and record pages show only explicitly approved information, with no cross-agent data leakage.

### WP-CRM-05 — end-to-end acceptance
- Agent: own lead → qualification/requirements → suggestions/shortlist → showing → attendance/feedback → follow-up.
- Manager: agency lead queue → assign/reassign → catalogue management → developer-confirmed booking → lifecycle/handoff → signed-contract `won`.
- Verify idempotent retry, stale version conflict, forbidden cross-agent access, partial UI save failure and audit continuity.
- Only after owner approval: unit tests, PostgreSQL acceptance and browser/runtime tests on the exact active commit.

## 7. Explicit non-goals and architecture guardrails

- No second CRM, buyer-order entity, showing registry, task store, calendar, interaction history, attachment store or finance ledger.
- No universal workflow engine expansion as a substitute for missing direct commands.
- No manager blanket access based only on the role name.
- No generic task create endpoint where the canonical task model requires an interaction or event link.
- No booking or property reservation without developer confirmation; KEY OS records the confirmed fact.
- No legal case-management system, legal approval platform, e-signature or AI/OCR review in this work package.
- No finance scope expansion here; Finance remains a separate manager-permissioned domain.
- No runtime, database, migration, Actions/CI, tests, browser or deployment until the separately documented owner authorization window.

## 8. Evidence and limitations

Static source paths reviewed on the active branch:

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs`
- `.../crm-http.mjs`
- `.../first-slice-crm-runtime.mjs`
- `.../lead-assignment-repository.mjs`
- `.../buyer-matching-repository.mjs`
- `.../real-estate-catalog-repository.mjs`
- `.../crm-calendar-event-repository.mjs`
- `.../crm-showing-feedback-repository.mjs`
- `.../timeline-scope-repository.mjs`
- `.../deal-repository.mjs`
- `.../deal-lifecycle-repository.mjs`
- `.../crm-attachment-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js`

This is a source-level static audit. It does not establish that the CRM runtime is currently mounted, that migrations are applied, that private storage/scanner services are provisioned, that the BFF is reachable in production, or that browser/API/database behavior passes. No tests, Actions/CI, migrations, runtime, browser, database or deployment were executed for this document.

**Release status remains:** `INTERNAL_ONLY / NOT_RELEASE_READY`.

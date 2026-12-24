# KEY OS — WP-10N Agency People, Talent & Organizational Development

**Status:** DOCUMENTATION-ONLY TARGET CONTRACT / OWNER REVIEW REQUIRED / INTERNAL_ONLY.  
**Date:** 2026-12-13.  
**Repository:** `nivsuvorov-wq/Agency`.  
**Architecture section:** §99.  
**Purpose:** define the people, capability and organizational-development layer for an agency whose work is coordinated through KEY OS.  
**Boundary:** WP-10N is not a second HRIS, payroll system, employee-account repository, CRM, learning platform or agent-finance module. It is a governed people-development and organizational-planning capability that links to canonical employee identity, permissions, tasks, knowledge and operational evidence.

## 99.1 Executive purpose

WP-10N helps the agency build and sustain a capable organization. It connects role expectations, competency standards, onboarding, learning, mentoring, development plans, organizational structure and workforce planning.

The system should answer:
- What roles and responsibilities exist, and who is accountable for each?
- What capabilities are required to perform a role safely and consistently?
- What evidence demonstrates that a person has learned or can perform a task?
- What onboarding and development steps remain open?
- Where does the organization have capability or capacity gaps?
- Which development actions have an owner, deadline and measurable outcome?
- How can managers support people without reducing them to opaque scores?

The central record is a **Development Plan** or **Capability Evidence Record**, linked to a canonical employee identity and approved role/competency definitions. The product supports managers and employees; it does not make employment decisions autonomously.

## 99.2 Scope and non-goals

**In scope**
1. Organizational structure, teams, roles, responsibilities and reporting relationships.
2. Role profiles and competency frameworks.
3. Professional standards and evidence-based capability assessment.
4. New employee onboarding and role-transition checklists.
5. Training paths, learning assignments and completion evidence.
6. Mentoring relationships and mentoring plans.
7. Individual development plans and career-path options.
8. Manager enablement and leadership development.
9. Workforce/capacity planning at team and role level.
10. Skills coverage, succession-risk and capability-gap summaries.
11. Review cycles, feedback records and development conversations.
12. Links to approved Knowledge Base playbooks, canonical Tasks/Calendar and employee account lifecycle.
13. Access controls, privacy, retention and audit for people-related records.
14. Management reporting on organizational capability without covert employee surveillance.

**Explicitly out of scope**
- Employee identity, authentication, account activation/deactivation and credentials as a new source of truth.
- Payroll, compensation calculation, commissions, agent settlements, employee financial accounts or any agent finance feature.
- Timekeeping, attendance, leave, benefits, employment contracts, legal HR case management or statutory personnel files unless a separate approved system owns them.
- Full HRIS replacement, applicant tracking system or external recruitment automation.
- A duplicate LMS/content hosting platform; training content remains in approved Knowledge Base or connected learning provider.
- CRM activity tracking or a shadow employee activity database.
- Automated performance ratings, employee rankings, disciplinary decisions, hiring/firing recommendations or compensation decisions.
- Emotion, personality, health, biometric, political, religious or other sensitive profiling.
- Unapproved background checks, scraping of personal profiles or covert monitoring.
- Automatic role changes, permission grants, account suspension or external communication.

## 99.3 Canonical source and ownership map

| Domain | Canonical owner | WP-10N responsibility |
|---|---|---|
| Employee identity and employment status | Existing employee directory / HR source, to be verified | Reference stable employee ID and status; never create a second identity |
| Authentication, account lifecycle and credentials | Existing identity/authentication and employee-account lifecycle services | Link onboarding/offboarding tasks; no credential writes |
| Roles and access capabilities | Authorization / permission model | Reference approved role definitions; no implicit permission grant |
| Organization and team membership | Owner-approved organizational registry (to be established or verified) | Manage only if explicitly designated canonical owner after audit |
| CRM outcomes and client work | CRM / Event Core | Use permitted evidence references; no copied activity log |
| Tasks, Calendar and workflow | Canonical Tasks / Calendar / Workflow | Link and route development actions through existing records |
| Standards, SOPs and learning materials | WP-10D Knowledge Base | Link approved versioned content; no duplicate content library |
| Goals and strategic priorities | WP-10H | Align development plans with approved organizational goals |
| Service standards and feedback | WP-10I | Consume approved quality standards; no shadow complaint records |
| Management analytics | WP-10M | Consume authorized aggregate capability/capacity indicators |
| Finance and agent financial data | Finance Core / separate future decision | No finance functionality in WP-10N |

If the canonical owner for employee status, organizational structure or a required field is unknown, the implementation must pause that capability pending source audit and owner decision. Do not silently introduce a competing registry.

## 99.4 Organizational structure and role architecture

The organization model should distinguish:
- legal/employing entity (if applicable and approved);
- business unit;
- team or operational group;
- position/role;
- role holder;
- manager/reporting relationship;
- responsibility and decision authority;
- effective-from/effective-to dates;
- role profile and competency framework version.

A role is a defined set of responsibilities, expected outcomes, capabilities and boundaries—not merely a permission bundle. Authorization remains in the canonical permission system. Holding a title does not automatically grant data access or mutation rights.

Organization changes are effective-dated and auditable. Historical snapshots must retain the structure and role definitions applicable at the time. Temporary acting roles and mentoring responsibilities must be distinguished from permanent appointments.

## 99.5 Role profiles and responsibility contracts

Each approved role profile includes:
- stable role ID, title and purpose;
- reporting line and key interfaces;
- responsibilities and expected outputs;
- decision rights and escalation boundaries;
- required and optional competencies;
- proficiency expectations by competency;
- required onboarding and learning paths;
- role-specific quality/safety standards;
- evidence types acceptable for demonstrating capability;
- review owner, version and effective date.

A role profile must not promise a compensation level or employment outcome. Compensation remains outside this system. Role expectations must be understandable, accessible and reviewed with the affected employee.

## 99.6 Competency framework

Competencies are observable capabilities, not personality labels. Each competency definition includes:
- stable competency ID and name;
- business relevance and observable behaviours;
- proficiency levels with concrete examples;
- role mappings and required levels;
- acceptable evidence types;
- assessment method and assessor qualifications, if required;
- version, owner and review date;
- known limitations and accommodations policy.

Example competency families for a real-estate agency:
- customer discovery and needs analysis;
- property/project knowledge and evidence verification;
- ethical and compliant client communication;
- qualification and consultation;
- showing preparation and execution;
- transaction coordination and handoff;
- CRM data quality and follow-up discipline;
- negotiation and objection handling;
- partner/developer communication;
- service recovery and complaint escalation;
- digital tools and operational process literacy;
- team leadership, coaching and decision-making.

The framework must not encode protected traits, personal beliefs or unsupported psychological categories. Proficiency levels describe demonstrated work capability in context, not a person's worth.

## 99.7 Evidence and capability assessment

Evidence may include:
- completed practical task or supervised demonstration;
- approved knowledge check;
- reviewed work sample with sensitive client data removed or access-restricted;
- observed role-play or simulation;
- mentor/manager observation with date and rubric;
- verified completion of an approved learning module;
- valid professional qualification where relevant.

Every assessment records competency/version, expected proficiency, evidence reference, assessor, date, context, feedback and review/expiry rules. Evidence must be proportionate to the claim. A training completion is not proof of real-world competence by itself.

Assessments must allow employee context, response and correction of factual errors. Disagreement or missing evidence is not automatically a negative rating. No opaque composite score may replace the underlying evidence.

## 99.8 Onboarding and role transitions

Onboarding is a structured, role-specific path with:
1. pre-start preparation tasks (only where legally and operationally appropriate);
2. access/account provisioning routed to canonical identity workflows;
3. introduction to agency values, policies and service standards;
4. role-specific product, market and process learning;
5. supervised practice and shadowing;
6. knowledge checks and practical evidence;
7. manager/mentor check-ins;
8. readiness review and open-gap plan.

A checklist item has owner, due date, status, evidence link and escalation policy. Completion of onboarding does not automatically activate privileged access; account provisioning remains under the canonical authorization lifecycle and explicit approval.

Role changes, return from leave (if an external HR source supplies a permitted event) and temporary assignments use transition plans. WP-10N must not store sensitive leave or medical details.

## 99.9 Learning paths and training governance

A learning path groups versioned Knowledge Base resources, external course references, practice tasks, assessments and mentoring sessions.

Each learning item defines:
- target role/competency;
- prerequisites;
- expected outcome;
- content owner and source;
- content version and last review;
- estimated effort (clearly labelled as estimate);
- completion evidence and assessment criteria;
- validity/refresh requirement, if any.

WP-10D remains the source of approved SOPs, playbooks and internal knowledge. WP-10N references those materials and records assignment/progress; it does not fork or silently rewrite them. When a source procedure changes, impacted learning paths are flagged for review.

## 99.10 Mentoring and coaching

Mentoring records include mentor, mentee, purpose, scope, start/end dates, cadence, agreed goals and check-in references. Coaching notes should be minimal, factual, development-focused and visible only to authorized participants.

The system must distinguish:
- operational supervision;
- professional mentoring;
- formal competency assessment;
- confidential employee relations processes (out of scope).

Private mentoring notes must not become covert performance dossiers. If a concern requires formal management action, it must be handled under an explicitly approved policy and canonical process, not hidden inside mentoring notes.

## 99.11 Individual development and career pathways

A Development Plan contains:
- employee and current role reference;
- agreed development objectives;
- target competencies and expected proficiency;
- learning/practice actions;
- mentor or manager support;
- evidence criteria;
- milestones and review dates;
- employee comments and acknowledgement;
- outcome, changes and next review.

Career pathways are illustrative options with transparent prerequisites, not promises of promotion. Employees may have specialist, managerial or lateral development paths. Plans must support reasonable accommodations and alternative evidence methods where appropriate.

Development plans do not determine salary, commission, title changes or access rights. Those decisions require separate authorized processes.

## 99.12 Performance and feedback boundaries

WP-10N supports regular development conversations and structured feedback, but it is not an autonomous performance-management engine.

Rules:
- separate business outcomes, process compliance, learning progress and observed competencies;
- use only validated evidence with context and fair denominators;
- consider lead quality, territory, tenure, role, workload and opportunity mix where relevant;
- do not infer capability from raw call/message/task counts;
- allow employee response and correction;
- make assessment criteria visible before the review period;
- prohibit secret scoring and black-box rankings;
- no automated disciplinary, compensation, hiring or termination recommendation.

Any formal employment appraisal policy requires explicit owner/legal review and a separate approval boundary. WP-10N's first release should prioritize onboarding, competency standards, learning and development—not employee ranking.

## 99.13 Workforce and capacity planning

Workforce planning supports role/team-level planning:
- approved strategic demand and service coverage;
- current team/role capacity;
- planned vacancies or role gaps (without applicant personal data);
- onboarding and ramp-up assumptions;
- capability coverage and single-point-of-failure risks;
- scenario ranges and assumptions;
- review owner and planning horizon.

Capacity estimates must disclose assumptions and should not be represented as exact available hours unless a canonical scheduling/time system provides those facts. The system must not make hiring decisions or automatically change headcount. Recruitment workflows and candidate personal data are out of scope.

## 99.14 Succession and continuity

Succession planning is restricted and sensitive. The first release may support role continuity mapping:
- critical role and essential responsibilities;
- documented backup coverage;
- knowledge concentration and process dependency;
- readiness evidence for temporary coverage;
- knowledge-transfer plan and owner.

Do not label named employees as guaranteed successors or expose succession plans broadly. Succession data requires separate owner approval, strict access, employee-data policy and periodic review. It must not be used as an automatic promotion decision.

## 99.15 Privacy, access and employee rights

People records require least-privilege access and clear purpose limitation. Capabilities are separate:
- view organization structure;
- view role profiles and competency definitions;
- view own development plan and own learning progress;
- view assigned mentee/mentor plan;
- manage team onboarding;
- assess an assigned competency;
- manage learning-path assignments;
- view scoped team capability summaries;
- administer framework versions;
- view restricted continuity planning;
- export approved aggregate reports.

The employee may view relevant personal development records and submit corrections/comments under approved policy. Managers see only their authorized scope. HR/owner access, if any, must be explicitly defined rather than assumed.

Sensitive personal data must not be collected unless a documented lawful purpose, access policy and retention rule exist. No health, biometric, family, religion, political opinion, sexuality, personality inference or private social-media data. Do not expose confidential mentoring notes or restricted succession information in team dashboards.

## 99.16 Lifecycle, retention and audit

Records use explicit lifecycle states, effective dates and version history. Retention and deletion rules must be defined by record category and applicable law before production use.

Audit events should record:
- actor and acting role;
- record and field category;
- action and timestamp;
- prior/new version references where appropriate;
- reason or workflow reference;
- authorization outcome;
- export/access events for restricted data.

Audit logs must not duplicate the full contents of sensitive notes. Corrections should preserve provenance without making inaccurate personal information permanently visible beyond lawful retention. Offboarding should revoke access through canonical account lifecycle and apply approved retention/access transfer rules; WP-10N must not disable accounts itself.

## 99.17 Integration and architecture boundaries

WP-10N should initially be a modular people-development layer that references canonical identities and existing systems.

Integration principles:
- employee IDs and employment status come from the verified canonical employee source;
- account activation/deactivation remains in the existing identity lifecycle;
- permission assignment remains in the canonical authorization system;
- tasks, reminders and check-ins use Tasks/Calendar;
- learning content and SOPs link to WP-10D;
- goals and initiatives reference WP-10H;
- management summaries are consumed by WP-10M under its metric governance;
- CRM/client evidence is referenced through permission-aware APIs;
- no direct cross-domain table writes;
- no shadow employee directory or duplicate event log.

Before implementation, audit the actual employee-account lifecycle, role/permission and task/calendar capabilities. Draft contracts do not prove an integration exists.

## 99.18 Release slices

**Slice 0 — source and policy audit**
- verify canonical employee identity/status source;
- audit account lifecycle and authorization;
- inventory existing role, team, task, calendar and knowledge structures;
- define privacy, retention and employee access rules;
- no new personal-data persistence.

**Slice 1 — role and competency foundations**
- role profiles and responsibility contracts;
- versioned competency definitions and proficiency examples;
- approved evidence taxonomy;
- no performance ranking or sensitive succession data.

**Slice 2 — onboarding and learning**
- role-based onboarding templates;
- learning paths linked to WP-10D;
- task/calendar references and progress;
- account provisioning remains external/canonical.

**Slice 3 — mentoring and development**
- mentoring plans and check-ins;
- individual development plans;
- employee feedback/correction and manager review;
- privacy and access acceptance required.

**Slice 4 — organizational planning**
- role/team capability coverage;
- capacity scenarios and continuity mapping;
- limited WP-10M aggregates;
- restricted succession only after separate approval.

## 99.19 Implementation backlog

| ID | Priority | Work item | Exit evidence |
|---|---|---|---|
| PPL-01 | P0 | Audit canonical employee identity and status source | Source ownership report |
| PPL-02 | P0 | Audit employee account lifecycle and permission boundaries | Lifecycle integration map |
| PPL-03 | P0 | Inventory existing organization/team/role structures | Canonical structure map |
| PPL-04 | P0 | Define people-data classification, purpose and retention | Privacy policy matrix |
| PPL-05 | P0 | Define employee access, correction and manager scope | Access/rights contract |
| PPL-06 | P0 | Create versioned role-profile schema | Role profile specification |
| PPL-07 | P0 | Create competency framework and proficiency rubric | Competency catalogue |
| PPL-08 | P0 | Define evidence types, assessor rules and appeal/correction flow | Assessment contract |
| PPL-09 | P1 | Design role-specific onboarding templates | Onboarding workflow spec |
| PPL-10 | P1 | Link learning paths to WP-10D versioned knowledge | Learning integration map |
| PPL-11 | P1 | Link development actions to canonical Tasks/Calendar | Task/calendar contract |
| PPL-12 | P1 | Define mentoring plan and confidential-note boundaries | Mentoring policy |
| PPL-13 | P1 | Define individual development plan lifecycle | Development plan contract |
| PPL-14 | P1 | Define role-transition and temporary-assignment process | Transition workflow |
| PPL-15 | P1 | Define fair feedback and performance-use restrictions | Fair-use policy |
| PPL-16 | P2 | Define team capability coverage and capacity scenarios | Workforce planning model |
| PPL-17 | P2 | Define role continuity mapping and restricted succession gate | Continuity policy |
| PPL-18 | P2 | Define WP-10M aggregate integration and suppression | Analytics contract |
| PPL-19 | P2 | Define audit, retention, offboarding and access transfer | Lifecycle governance pack |
| PPL-20 | P2 | Produce implementation readiness and owner decision register | Release readiness review |

## 99.20 Acceptance scenarios

Specification only; NOT RUN.

1. Every employee reference resolves to the canonical employee identity source.
2. WP-10N cannot create a competing employee identity or employment-status record.
3. Account activation, deactivation and credential changes remain in the canonical identity lifecycle.
4. A job title or role profile does not automatically grant authorization capabilities.
5. Every role profile has an owner, version, effective date and review date.
6. Role responsibilities and decision boundaries are visible to the affected role holder.
7. Competency definitions describe observable behaviours rather than personality traits.
8. Proficiency levels include concrete examples and acceptable evidence.
9. Assessment records identify the competency version, assessor, date and evidence.
10. Learning completion alone is not represented as proof of practical competence.
11. An employee can view their permitted development records and submit a correction/comment.
12. Manager access is limited to the authorized team/record scope.
13. Restricted mentoring notes are not exposed in general team dashboards or exports.
14. Onboarding tasks have an owner, due date, status and evidence/reference where applicable.
15. Onboarding completion does not automatically grant privileged system access.
16. Learning paths link to the current approved WP-10D source version.
17. A changed SOP or playbook flags dependent learning paths for review.
18. Development actions route through canonical Tasks/Calendar rather than a parallel task tracker.
19. Mentoring is distinguished from formal competency assessment and employee-relations processes.
20. Development plans have agreed objectives, actions, evidence criteria and review dates.
21. Career pathways are labelled as options, not guaranteed promotion promises.
22. Role transitions preserve effective dates and historical role context.
23. Temporary acting responsibilities are distinguished from permanent role assignments.
24. Feedback criteria are visible and applied consistently for the defined review period.
25. Employee responses and factual corrections are preserved through an approved process.
26. Raw calls, messages or task counts cannot alone determine employee capability or value.
27. No opaque composite score or hidden employee ranking is produced.
28. No automated hiring, firing, disciplinary, promotion or compensation decision is made.
29. Workforce planning exposes assumptions and does not claim unsupported exact capacity.
30. No automatic headcount or recruitment action is initiated.
31. Succession/continuity data is restricted and unavailable absent explicit approval.
32. Sensitive personal categories are not collected for profiling or assessment.
33. Export permissions are at least as strict as on-screen access and are audited.
34. Retention and deletion rules are defined before production persistence of people records.
35. Offboarding access revocation is delegated to the canonical account lifecycle.
36. Audit events record access and changes without duplicating sensitive note contents.
37. WP-10M receives only approved aggregates and cannot drill through unauthorized people records.
38. WP-10N does not duplicate CRM, HRIS, LMS, payroll, finance or employee-account systems.
39. Agent finance, commissions, payroll and settlements are absent from WP-10N.
40. All integration assumptions are verified against actual source code/contracts before implementation is declared ready.

## 99.21 Open owner decisions

1. Which system is the canonical employee identity and employment-status source?
2. Who owns the organization chart, team membership and effective-dated role assignments?
3. Which role profiles are required for the first release?
4. Which competency families are mandatory for agents, team leaders and managers?
5. Who approves competency definitions and proficiency rubrics?
6. Which evidence types are acceptable for each competency, and who may assess them?
7. What employee access and correction rights apply to development and assessment records?
8. Which manager roles may view team-level development information?
9. What categories of mentoring notes, if any, may be stored, and who can see them?
10. Which onboarding milestones are mandatory before independent client work?
11. Which learning resources in WP-10D are approved prerequisites for each role?
12. Should the first release include a formal review cycle, or only development conversations?
13. What policy governs fair assessment, accommodations and disputed evaluations?
14. Which performance uses are explicitly prohibited beyond the baseline restrictions in this contract?
15. What is the retention period and deletion process for each people-record category?
16. Who may administer role and competency framework versions?
17. Which team/role capacity indicators are useful and sufficiently supported by source data?
18. Is role continuity mapping needed in the first release, and who may access it?
19. Should any succession-planning capability be permitted at all, given its sensitivity?
20. Which minimal onboarding, competency and development features define the first usable release?

## 99.22 Readiness conclusion and next sequence

**Verdict: WP-10N is a target architecture contract, not an implemented HR product.** The safest first release is role profiles, competency standards, onboarding and learning-path references—after verifying the canonical employee identity and account lifecycle and approving people-data policy.

Recommended sequence:
1. Complete PPL-01..PPL-05 before creating any new people records.
2. Resolve owner decisions 1–9, including identity ownership, employee access and mentoring privacy.
3. Audit WP-10D, Tasks/Calendar, role/permission and employee-account lifecycle contracts against actual implementation.
4. Approve a small set of role profiles and competency rubrics with observable evidence.
5. Deliver onboarding and learning paths linked to canonical Knowledge Base and Tasks/Calendar.
6. Add development plans and mentoring only after employee visibility, correction, access and retention controls pass review.
7. Consider capacity and continuity summaries only after source coverage and WP-10M aggregation rules are validated.

**Release boundary:** documentation only. No code, schema, migration, API route, permission, employee record, account, credential, HRIS/LMS provider, learning content, role assignment, assessment, review, mentoring note, personal-data store, payroll, commission, agent finance, task, calendar event, export, test, CI, runtime, browser, database, environment or deployment change is made. All 40 scenarios are NOT RUN. Agent finance remains outside scope. `main` is untouched.


## Current repository/product status and implementation boundary — 2026-12-24

This work package remains a documentation-only target contract requiring owner review; it is not an implemented KEY OS capability, accepted workflow or approved release scope. Its proposed records, lifecycle, metrics, permissions and integrations must not be inferred from existing CRM, catalogue, task, knowledge, finance or audit source components. Any integration must reuse canonical domain owners and pass separate scope, privacy, security and acceptance gates. The `INTERNAL_ONLY` / `main is untouched` wording above describes the draft's original preparation boundary, not current repository visibility or a current release authorization. Repository visibility is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No implementation or production use is authorized by this document.
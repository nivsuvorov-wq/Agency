# KEY OS — WP-10P Agency Quality Management, Process Excellence & Continuous Improvement

**Status:** DOCUMENTATION-ONLY TARGET CONTRACT / OWNER REVIEW REQUIRED / NOT IMPLEMENTED.  
**Date:** 2026-12-13.  
**Architecture section:** §101.  
**Purpose:** establish a measurable, evidence-based quality and continuous-improvement operating loop across the agency without creating duplicate CRM, complaint, analytics, task, knowledge or audit systems.  
**Core principle:** improve processes and service outcomes by fixing systems, not by covertly scoring or surveilling people.

## 101.1 Executive purpose

WP-10P defines how the agency identifies quality gaps, investigates recurring failures, prioritizes improvements, assigns corrective actions, verifies effectiveness and preserves lessons learned.

The system should make it possible to answer:
- What quality standard applies to this process or service?
- What evidence indicates a gap, defect, repeated failure or avoidable delay?
- Is the issue an isolated event or a systemic process problem?
- What is the likely root cause, and how confident are we?
- Who owns the process and the corrective action?
- What change will be made, how will it be verified and when?
- Did the intervention improve the intended outcome without creating a new problem?
- Which lessons should update the canonical SOP, training path or management decision?

WP-10P is a **quality-management and improvement coordination layer**. It does not own source transactions or customer cases. It consumes authorized evidence from canonical systems and coordinates structured improvement work.

## 101.2 Scope and non-goals

**In scope**
1. Quality standards and measurable process/service criteria.
2. Process ownership and quality-control plans.
3. Quality observations, findings and evidence references.
4. Defect, incident, deviation and recurring-problem classification.
5. Root-cause analysis and contributing-factor records.
6. Corrective and preventive action (CAPA) coordination.
7. Improvement proposals, prioritization and experiment records.
8. Process audits and sampling plans, where authorized.
9. Service-quality reviews and cross-functional process reviews.
10. Effectiveness verification and recurrence monitoring.
11. Lessons learned and approved knowledge-base updates by reference.
12. Quality review cadence, governance and escalation.
13. Aggregate quality metrics and trend analysis.
14. Links to customer feedback, complaints and operational outcomes.
15. Process maturity and continuous-improvement portfolio.

**Explicitly out of scope**
- Replacing CRM, transaction/deal records, property catalogue or client history.
- Replacing WP-10I complaint and customer-experience case management.
- Replacing WP-10M BI, dashboards or metric computation.
- Replacing Tasks/Calendar, project management or Decision Center.
- Replacing WP-10D Knowledge Base or storing duplicate SOPs.
- Becoming a general compliance, legal case-management or certification platform.
- Automated employee ranking, hidden performance scores or disciplinary decisions.
- Covert monitoring of calls, chats, screens, personal devices or employee behaviour.
- Inferring individual competence, intent or motivation from outcome metrics.
- Automatically changing production workflows or policies based on statistical signals.
- Creating financial accounting, agent settlements, commission or payroll workflows.

## 101.3 Quality-management operating model

WP-10P follows a closed improvement loop:

**Define standard → observe evidence → identify gap → analyze cause → approve action → implement through canonical owner → verify effectiveness → standardize learning.**

Every stage must have an accountable owner and a traceable source. An observation is not automatically a defect; a defect is not automatically an individual failure; a root-cause hypothesis is not a verified cause.

The model separates:
- **standard** — what should happen and under which conditions;
- **observation** — what evidence was seen;
- **finding** — a confirmed or suspected deviation from a standard;
- **problem** — a systemic or recurring condition requiring investigation;
- **action** — an approved intervention with owner and due date;
- **verification** — evidence that the action worked as intended;
- **learning** — approved change to standard work, training or policy.

## 101.4 Canonical source and ownership map

| Domain | Canonical owner | WP-10P responsibility |
|---|---|---|
| Customer complaints and service recovery | WP-10I / CRM case owner | Reference authorized cases and aggregate patterns; no duplicate complaint store |
| CRM contacts, leads, deals and interactions | CRM | Reference source IDs and permitted outcome evidence |
| Property and developer catalogue | Canonical catalogue / WP-10K | Reference listing/data quality findings and owner actions |
| Marketing campaigns and lead acquisition | WP-10J and attribution source | Reference campaign/process evidence; no second attribution engine |
| Business development and partners | WP-10L / WP-10K | Reference partner-process findings |
| Goals and strategic initiatives | WP-10H | Align improvement portfolio with approved objectives |
| Management analytics | WP-10M | Consume governed metrics and provide quality definitions/metadata |
| Policies, SOPs and playbooks | WP-10D | Propose updates by reference; canonical content remains in WP-10D |
| People roles and development | WP-10N | Link role-relevant training and support; no employee rating |
| Internal communications/change rollout | WP-10O | Coordinate approved process-change communication |
| Decisions | Decision Center | Reference approvals and decision rationale |
| Work execution and deadlines | Tasks / Calendar | Assign and track actions in canonical task system |
| Identity and permissions | Canonical identity/authorization | Enforce ownership, access and audit controls |
| Financial records | Finance Core | No accounting or financial record ownership |

If a canonical source or API is not verified, the integration remains a target interface, not an assumed capability. WP-10P must not create shadow records to compensate for an unavailable source.

## 101.5 Quality standards and process catalogue

A Quality Standard defines an expected outcome or control for a specific process version. It includes:
- standard ID, title, owner and scope;
- linked process/SOP and version;
- expected outcome and observable criteria;
- applicability and exclusions;
- evidence source and collection method;
- measurement definition and denominator;
- review cadence and effective period;
- severity/impact guidance;
- approval and change history.

Standards must be testable and proportionate. Avoid vague criteria such as “excellent attitude” or “high motivation”. Prefer observable process outcomes such as complete required information, timely handoff, accurate catalogue data or documented customer next step.

WP-10P references the process catalogue and WP-10D documents; it does not become a second process-document repository.

## 101.6 Quality observation and finding model

A Quality Observation records a signal that may warrant review:
- source system and source record reference;
- process/standard/version under review;
- observation date and reporting period;
- factual description, not personal judgement;
- evidence pointer and access classification;
- observed impact or potential impact;
- confidence and evidence completeness;
- reporter/reviewer and review state.

A Quality Finding is created only after review. It includes:
- finding category: nonconformity, defect, delay, data-quality issue, customer-impact issue, control gap or improvement opportunity;
- severity and rationale;
- affected process and scope;
- confirmed facts versus hypotheses;
- owner and disposition;
- related problem/action references.

Duplicate signals should be linked or deduplicated by reference rather than copied as separate cases.

## 101.7 Severity, impact and prioritization

Severity should be based on observable impact and risk, not the seniority or perceived worth of an employee.

Potential dimensions:
- customer harm or service disruption;
- legal, privacy or security exposure (route to authorized specialist process);
- operational rework and delay;
- recurrence and spread across processes;
- financial/business impact as sourced from authorized systems;
- confidence and evidence quality;
- urgency and reversibility.

Priority combines impact, recurrence, urgency, confidence and effort. The scoring rubric must be transparent and configurable only through governed changes. A numeric score is a triage aid, not a substitute for accountable judgement.

## 101.8 Root-cause analysis

Root-cause analysis is a structured investigation, not a field for assigning blame.

Supported methods may include:
- 5 Whys;
- fishbone / cause-and-effect;
- process mapping and handoff analysis;
- fault-tree analysis where appropriate;
- Pareto analysis over validated aggregate categories;
- timeline reconstruction from authorized source events.

A Root Cause Record contains:
- problem reference and investigation owner;
- scope and evidence set;
- observed sequence/process boundary;
- confirmed causes, contributing factors and open hypotheses;
- evidence supporting or contradicting each hypothesis;
- confidence and unresolved questions;
- proposed intervention and expected mechanism;
- reviewer/approval and investigation history.

The record must distinguish “unknown” from “no cause”. Do not force a single cause when evidence supports multiple contributing factors.

## 101.9 Corrective and preventive actions (CAPA)

A CAPA item includes:
- action ID and linked finding/problem;
- corrective, preventive or containment classification;
- intended outcome and causal mechanism;
- accountable owner and supporting roles;
- canonical task reference and due date;
- implementation scope and dependencies;
- risk/side-effect assessment;
- evidence required for completion;
- effectiveness measure, baseline and target;
- verification owner and review date;
- status, deferral reason and approval history.

Completion of a task does not equal effectiveness. Closure requires a separate verification decision with evidence. Overdue actions escalate according to an approved policy, not through public employee shaming.

## 101.10 Continuous-improvement proposals and experiments

An Improvement Proposal captures a testable opportunity:
- problem/opportunity statement;
- affected process and stakeholder;
- baseline evidence;
- proposed change and expected benefit;
- assumptions and risks;
- experiment design and success criteria;
- timebox, owner and dependencies;
- approval route and rollback plan;
- outcome and recommendation.

Where safe and practical, use small controlled experiments before broad rollout. Experiments must not compromise customer rights, data privacy, contractual commitments or required controls. No production change is triggered automatically by WP-10P.

## 101.11 Process audits and sampling

Process reviews may be scheduled or triggered by risk, recurrence or material change. An audit plan defines:
- scope, standard and process version;
- objective and authorized reviewer;
- sampling frame and selection method;
- sample size rationale and period;
- evidence access and privacy restrictions;
- review checklist and finding rules;
- reporting and appeal/correction route.

Sampling must avoid misleading conclusions from tiny or biased samples. Where a sample cannot support a reliable inference, report it as exploratory evidence rather than a population-wide failure rate.

WP-10P audits processes and controls. It does not authorize covert employee surveillance or unrestricted access to private communications.

## 101.12 Customer experience and service-quality connection

Customer complaints, feedback and service-recovery records remain in WP-10I/CRM. WP-10P may link a verified pattern to a process finding or improvement problem.

Controls:
- customer-level data is minimized and permission-checked;
- aggregate themes are preferred where individual details are unnecessary;
- one complaint may be evidence for a finding but is not automatically proof of systemic failure;
- service recovery remains with the canonical customer-case owner;
- process improvement must not delay an urgent customer response;
- customer-facing promises or policy changes require approval in their canonical domain.

## 101.13 Data quality and operational control improvement

WP-10P may coordinate quality work for:
- missing or inconsistent CRM data;
- duplicate contacts or property records;
- incomplete lead handoffs;
- stale catalogue information;
- inaccurate campaign/source attribution;
- missing next steps or task ownership;
- repeated workflow failures.

The source domain remains responsible for validation rules, data correction and write paths. WP-10P tracks the finding and verifies the agreed outcome by reading canonical evidence; it does not directly patch foreign-domain records.

## 101.14 Improvement portfolio and governance cadence

The improvement portfolio groups work by:
- customer journey;
- process/domain;
- strategic objective;
- risk/control theme;
- recurring root cause;
- cross-functional dependency.

Suggested cadence:
- weekly operational quality triage;
- monthly cross-functional process review;
- quarterly improvement portfolio and standards review;
- event-driven review after material incidents or process changes.

Cadence is configurable by the owner. Meetings and decisions remain in canonical calendar/meeting/Decision Center systems. WP-10P stores references and status metadata, not duplicate minutes.

## 101.15 Effectiveness verification and recurrence

An action can be marked:
- proposed;
- approved;
- in progress;
- implemented_pending_verification;
- effective;
- partially_effective;
- ineffective;
- deferred;
- cancelled.

Verification compares the agreed baseline and post-change evidence over a suitable period. The verifier should be independent of the action owner where risk warrants it.

Effectiveness review considers:
- target measure and actual result;
- sample/period adequacy;
- unintended side effects;
- recurrence of the original finding;
- evidence source reliability;
- whether the standard or process needs revision.

If the intervention fails, reopen investigation or create a new linked action. Do not mark an action effective merely because it was delivered.

## 101.16 Lessons learned and knowledge lifecycle

Approved lessons are transferred to WP-10D by a governed update request. WP-10P retains the improvement case and a reference to the resulting document version.

A lesson should include:
- context and process boundary;
- observed failure/opportunity;
- validated contributing factors;
- successful/unsuccessful intervention;
- limitations and applicability;
- owner and review date.

No automatic publication of unverified findings into official SOPs. WP-10D owners retain editorial and approval authority.

## 101.17 Roles and segregation of duties

Roles may include:
- **Quality Owner** — accountable for quality framework and standards.
- **Process Owner** — accountable for process performance and remediation.
- **Reviewer/Auditor** — evaluates evidence within authorized scope.
- **Finding Owner** — coordinates investigation and disposition.
- **Action Owner** — implements approved corrective action.
- **Verifier** — evaluates effectiveness.
- **Improvement Sponsor** — approves scope, priority and resources.
- **Knowledge Owner** — approves resulting SOP/playbook changes.
- **Administrator** — maintains configuration and access, without bypassing governance.

For material findings, separate action execution and effectiveness verification where practical. Role assignment must use canonical identity and permissions; no local shadow user directory.

## 101.18 Metrics and management reporting

Potential metrics:
- findings by category, severity and process;
- recurrence rate by validated problem category;
- time from finding to triage and action approval;
- CAPA ageing and overdue status;
- effectiveness verification rate;
- percentage of actions verified effective;
- repeated defect rate after intervention;
- customer-impact themes from authorized aggregates;
- process standard coverage and review freshness;
- improvement throughput and realized outcome.

Metric definitions, denominators, reporting windows and data quality must be explicit. WP-10M remains the canonical management analytics layer. WP-10P supplies domain definitions and authorized source references, not a second BI engine.

No individual quality leaderboard, hidden employee score, automatic disciplinary recommendation or performance ranking is permitted. Team-level metrics require context and must not be used to infer individual performance.

## 101.19 Privacy, security, evidence and audit

Controls:
- least-privilege access to source evidence;
- classification and minimization of customer/employee data;
- redaction of unnecessary personal details;
- audit of access, export, finding changes and closure decisions;
- retention by finding/action category and applicable policy;
- separation of confidential legal/security investigations from ordinary improvement work;
- no covert monitoring or personal-device inspection;
- no unrestricted transcript or message ingestion;
- documented purpose and authority for every audit/sampling programme.

A finding must link to source evidence with permission checks at access time. A copied screenshot or export is not the default evidence store.

## 101.20 Integration and technical boundaries

Target integrations:
- WP-10I/CRM: complaint and customer journey references;
- CRM: lead/deal/handoff and interaction evidence references;
- catalogue: listing/property data-quality references;
- WP-10J: marketing process and acquisition evidence;
- WP-10K/WP-10L: developer/partner process references;
- WP-10H: strategic goals and initiative alignment;
- WP-10M: metric definitions and aggregate reporting;
- WP-10D: approved SOP/playbook and lessons-learned lifecycle;
- WP-10N: role-relevant learning references, not employee evaluation;
- WP-10O: approved change communication and awareness;
- Decision Center: approval and decision references;
- Tasks/Calendar: action execution and review cadence;
- identity/authorization: access and segregation of duties.

No cross-domain direct writes. No assumed event bus, API, webhook, data warehouse, audit log or provider until verified in source code and runtime. All integrations require contract tests and source ownership confirmation before implementation.

## 101.21 Release slices

**Slice 0 — source and governance audit**
- map existing quality-related records and domain owners;
- verify source evidence, permissions and task/decision references;
- define severity, retention, review and CAPA policy;
- no new operational records or UI.

**Slice 1 — standards and findings register**
- quality standard catalogue by reference;
- observation/finding metadata and source links;
- ownership, triage and disposition;
- basic review history.

**Slice 2 — root cause and CAPA coordination**
- structured investigation;
- corrective/preventive actions linked to canonical tasks;
- approval and segregation-of-duties rules.

**Slice 3 — improvement portfolio and verification**
- improvement proposals and controlled experiments;
- effectiveness checks and recurrence;
- cross-functional review cadence.

**Slice 4 — knowledge, change and analytics loop**
- approved WP-10D update requests;
- WP-10O change communication references;
- WP-10M aggregate metrics and quality trends.

## 101.22 Implementation backlog

| ID | Priority | Work item | Exit evidence |
|---|---|---|---|
| QEX-01 | P0 | Audit existing quality, complaint, incident and audit records across domains | Source ownership map |
| QEX-02 | P0 | Verify canonical process catalogue and WP-10D references | Process/standard linkage contract |
| QEX-03 | P0 | Verify CRM, WP-10I and catalogue evidence access patterns | Evidence source matrix |
| QEX-04 | P0 | Define finding/problem/observation taxonomy and lifecycle | Domain data contract |
| QEX-05 | P0 | Define severity, impact and prioritization rubric | Approved triage policy |
| QEX-06 | P0 | Define roles, permissions and segregation of duties | Authorization/RACI matrix |
| QEX-07 | P0 | Define evidence minimization, retention and audit rules | Privacy/security review |
| QEX-08 | P0 | Define quality standard metadata and version references | Standard contract |
| QEX-09 | P1 | Design observation intake and finding review workflow | UX and workflow specification |
| QEX-10 | P1 | Design root-cause investigation record and evidence model | RCA contract |
| QEX-11 | P1 | Define CAPA lifecycle, owner and verifier workflow | CAPA specification |
| QEX-12 | P1 | Link actions to canonical Tasks/Calendar and Decision Center | Integration contract |
| QEX-13 | P1 | Define audit sampling plan and reporting safeguards | Sampling policy |
| QEX-14 | P1 | Define improvement proposal and experiment workflow | Experiment contract |
| QEX-15 | P1 | Define effectiveness verification and recurrence rules | Verification policy |
| QEX-16 | P2 | Define cross-functional improvement portfolio and review cadence | Governance operating model |
| QEX-17 | P2 | Define WP-10D lessons-learned update handoff | Knowledge lifecycle contract |
| QEX-18 | P2 | Define WP-10O change rollout linkage | Change adoption integration |
| QEX-19 | P2 | Define quality metric semantics and WP-10M reporting contract | Metrics dictionary |
| QEX-20 | P2 | Produce implementation readiness and acceptance evidence pack | Release readiness decision |

## 101.23 Acceptance scenarios

Specification only; NOT RUN.

1. Every quality standard has an owner, scope, process reference and version.
2. Standards use observable criteria and avoid subjective personality judgements.
3. Observations retain source references and evidence classification.
4. An observation is not automatically treated as a confirmed finding.
5. Findings distinguish facts, hypotheses and unknowns.
6. Duplicate observations can be linked without duplicating source cases.
7. Severity includes rationale and observable impact.
8. Prioritization rubric is transparent and version-controlled.
9. Root-cause analysis supports multiple contributing factors.
10. Root-cause records link each conclusion to supporting or contradicting evidence.
11. The system does not force an unsupported single root cause.
12. Findings have accountable owners and explicit disposition.
13. CAPA items link to the originating finding/problem.
14. Action execution routes through canonical Tasks/Calendar.
15. Completing a task does not automatically close or verify a CAPA.
16. Effectiveness verification has a measure, baseline, review period and verifier.
17. Ineffective actions can be reopened or linked to a new investigation.
18. Audit sampling records its frame, selection method and limitations.
19. Small or biased samples are not represented as reliable population-wide rates.
20. WP-10P audits processes and controls, not private employee communications.
21. Customer complaints remain canonical in WP-10I/CRM.
22. Customer-level evidence is minimized and access-checked.
23. One complaint is not automatically treated as proof of systemic failure.
24. Source-domain data correction remains with the canonical source owner.
25. WP-10P does not directly mutate foreign-domain records.
26. Improvement proposals include baseline, expected outcome, risks and rollback plan.
27. Production process changes require approval in the canonical governance workflow.
28. Approved lessons are transferred to WP-10D through its update/approval process.
29. WP-10O handles change communication while WP-10P tracks quality impact and verification.
30. WP-10M remains the canonical management analytics layer.
31. Metric definitions specify numerator, denominator, period and source.
32. No individual employee quality leaderboard or hidden score is produced.
33. No automated disciplinary or employment decision is triggered by quality metrics.
34. Role and permission checks protect findings and evidence at read/export time.
35. Sensitive legal/security matters are routed to separately authorized processes.
36. Audit trails record material finding, action, verification and export changes.
37. Retention follows approved category-specific policy.
38. Provider/source outages do not create fabricated evidence or false closure.
39. The system does not duplicate CRM, complaint management, tasks, BI or Knowledge Base.
40. Implementation readiness is not declared until source ownership, permissions and integration contracts are verified.

## 101.24 Open owner decisions

1. Which existing system or process currently owns quality findings, if any?
2. Who is the executive owner of the agency quality framework?
3. Which business processes are in the first release scope?
4. Which standards are mandatory, and who approves each standard?
5. What severity levels and escalation thresholds should be used?
6. Which categories require formal root-cause analysis?
7. Who may initiate an audit or sampling review?
8. What sampling sizes and review frequency are proportionate for each process?
9. Which roles may see customer-linked evidence, and under what purpose?
10. What retention periods apply to findings, evidence references and CAPA history?
11. Who approves corrective actions that change cross-team processes?
12. When must action owner and effectiveness verifier be different people?
13. Which actions require a formal Decision Center approval?
14. Which operational tasks should be created automatically versus manually after review?
15. What constitutes sufficient evidence for CAPA effectiveness?
16. How long should recurrence be monitored before closure?
17. Which lessons may be promoted to WP-10D, and who approves publication?
18. Which quality changes require WP-10O communication or acknowledgement?
19. Which aggregate quality metrics may managers see, and what cohort thresholds apply?
20. What is the minimum useful first release: standards/findings register, or standards/findings plus CAPA coordination?

## 101.25 Readiness conclusion and next sequence

**Verdict: WP-10P is a target architecture contract, not an implemented quality-management product.** The recommended first release is a standards-and-findings register with canonical source references, accountable ownership and review history. CAPA coordination should follow only after task, decision, identity and evidence contracts are verified.

Recommended sequence:
1. Complete QEX-01..QEX-08 before designing production UI or schemas.
2. Resolve owner decisions 1–10, especially process scope, quality authority, severity and evidence access.
3. Verify current complaint, CRM, catalogue, task, decision, knowledge and analytics implementations.
4. Deliver findings and standards without duplicating domain source records.
5. Add RCA and CAPA workflows with segregation of duties.
6. Add effectiveness verification and recurrence review.
7. Integrate knowledge updates, change communications and aggregate analytics only after governance approval.

**Release boundary:** documentation only. No code, schema, migration, API route, permission, employee record, customer case, quality finding, audit, CAPA, task, calendar event, decision, knowledge document, notification, export, test, CI, runtime, browser, database, environment or deployment change is made. All 40 scenarios are NOT RUN. `main` is untouched.


## Current repository/product status and implementation boundary — 2026-12-24

This work package remains a documentation-only target contract requiring owner review; it is not an implemented KEY OS capability, accepted workflow or approved release scope. Its proposed records, lifecycle, metrics, permissions and integrations must not be inferred from existing CRM, catalogue, task, knowledge, finance or audit source components. Any integration must reuse canonical domain owners and pass separate scope, privacy, security and acceptance gates. The `INTERNAL_ONLY` / `main is untouched` wording above describes the draft's original preparation boundary, not current repository visibility or a current release authorization. Repository visibility is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No implementation or production use is authorized by this document.
# KEY OS — WP-10Q Agency Risk Management, Internal Controls & Business Continuity

**Status:** DOCUMENTATION-ONLY TARGET CONTRACT / OWNER REVIEW REQUIRED / NOT IMPLEMENTED.  
**Date:** 2026-12-13.  
**Architecture section:** §102.  
**Purpose:** provide the agency with a proportionate, evidence-based way to identify material business risks, assign owners, define practical controls, coordinate incident response and maintain continuity of critical operations.  
**Boundary:** WP-10Q is an agency operating-risk coordination layer. It is not a bank-grade GRC suite, security operations centre, legal case-management system, disaster-recovery platform or duplicate task/incident/analytics system.

## 102.1 Executive purpose

WP-10Q helps leadership understand what could materially disrupt the agency, what safeguards exist, who is accountable and how the business will continue when a critical process, person, supplier or system becomes unavailable.

It should answer:
- What are the agency's material operational, commercial, technology, compliance and continuity risks?
- Which risks are current, who owns them and what evidence supports the assessment?
- Which controls reduce likelihood or impact, and are they actually operating?
- What incidents or near misses reveal a control weakness?
- Which processes, people, systems and suppliers are critical to continued operation?
- What happens if CRM, telephony, website, internet, email, payments or a key supplier becomes unavailable?
- What is the manual fallback, recovery priority and acceptable outage window?
- Which decisions or investments are needed to reduce exposure?

WP-10Q is designed for a small-to-growing real-estate agency. Start with a clear risk register, a small set of critical controls and practical continuity playbooks. Do not introduce heavyweight enterprise governance before the business has the operational maturity to use it.

## 102.2 Scope and non-goals

**In scope**
1. Agency risk taxonomy and risk register.
2. Risk assessment based on likelihood, impact, velocity and exposure.
3. Risk owners, treatment plans and review cadence.
4. Internal control catalogue and control ownership.
5. Control design, operation evidence and review status.
6. Risk indicators and threshold-based escalation.
7. Incident and near-miss references with source ownership preserved.
8. Business impact analysis for critical agency processes.
9. Critical dependency register: people/roles, systems, suppliers, data and facilities.
10. Business continuity plans and manual workarounds.
11. Recovery objectives and prioritized restoration sequence.
12. Scenario exercises, tabletop reviews and lessons learned.
13. Third-party and supplier dependency risk.
14. Access, data handling and operational resilience control references.
15. Management risk reporting and decision support.

**Explicitly out of scope**
- Bank-grade enterprise GRC, capital adequacy, credit risk, market risk or regulatory risk engines.
- A second security monitoring/SIEM/SOC or vulnerability management platform.
- Replacing incident management in source systems or creating a general support ticketing system.
- Replacing Finance Core, accounting, payments, agent settlements or payroll.
- Replacing CRM, Tasks/Calendar, Decision Center, WP-10P quality management or WP-10M BI.
- Legal advice, legal case management or automated compliance certification.
- Automated risk acceptance, contract approval or policy changes without accountable approval.
- Covert employee monitoring, personal-device surveillance or employee risk scoring.
- Guaranteeing recovery times that have not been tested with the actual provider and infrastructure.
- Storing credentials, secret keys, identity documents or unrestricted sensitive evidence.

## 102.3 Risk-management operating principles

1. **Proportionate:** manage risks according to business impact and operational maturity.
2. **Owned:** every material risk has a named accountable role and review date.
3. **Evidence-based:** distinguish verified facts, estimates, assumptions and unknowns.
4. **Actionable:** every unacceptable exposure has a treatment, acceptance or escalation decision.
5. **Source-preserving:** source domains own their records; WP-10Q references them.
6. **No false precision:** numeric ratings support discussion; they do not create objective certainty.
7. **No blame automation:** risk records describe business exposure and controls, not employee worth.
8. **Tested continuity:** plans are not considered ready merely because a document exists.
9. **Least privilege:** access to risk and incident evidence is scoped and audited.
10. **Continuous review:** material changes, incidents and near misses trigger reassessment.

## 102.4 Canonical source and ownership map

| Domain | Canonical owner | WP-10Q responsibility |
|---|---|---|
| Strategic objectives and initiatives | WP-10H | Reference objectives and strategic exposure |
| Quality findings and CAPA | WP-10P | Link material risks and control weaknesses to findings/actions |
| Customer complaints and service recovery | WP-10I / CRM | Reference customer-impacting incident patterns |
| CRM leads, deals and interactions | CRM | Reference business-process dependencies and authorized evidence |
| Knowledge, SOPs and playbooks | WP-10D | Link approved continuity and control procedures |
| People, roles and succession/development | WP-10N | Reference critical role coverage; no employee risk ranking |
| Internal communications and change rollout | WP-10O | Coordinate approved incident/change notices |
| Management analytics | WP-10M | Consume/report governed aggregate risk indicators |
| Tasks and deadlines | Tasks / Calendar | Execute treatment and recovery actions |
| Formal approvals and decisions | Decision Center | Record risk acceptance and material response decisions |
| Technology, access and security events | Existing verified IT/security owners and source tools | Reference incidents and controls; no duplicate security platform |
| Supplier/developer relationships | WP-10K / WP-10L and procurement owner if present | Reference supplier dependencies and approved reviews |
| Financial records | Finance Core | Reference approved business-impact information; no financial ledger |
| Identity and authorization | Canonical identity/permission services | Enforce role and access boundaries |

Where a source owner, system or integration is not verified, it remains a target dependency. WP-10Q must not assume a security event feed, uptime API, backup service, supplier register or incident platform exists.

## 102.5 Risk taxonomy

Initial risk categories:
- **Strategic:** business model, market shifts, concentration, growth assumptions and strategic dependency.
- **Commercial:** lead supply, conversion volatility, pipeline concentration, pricing and partner dependency.
- **Operational:** process failure, handoff gaps, capacity constraints, key-person dependency and service interruption.
- **Technology:** CRM, website, telephony, email, internet, hosting, devices, integrations and data availability.
- **Information security and privacy:** unauthorized access, disclosure, loss, phishing and mishandling of personal/customer data.
- **Third-party:** supplier outage, contract dependency, service degradation, vendor exit or support failure.
- **People and capability:** critical role coverage, onboarding gaps, absence and insufficient backup capability; never a personal risk score.
- **Legal and regulatory:** obligations relevant to agency operations, routed to qualified legal/compliance review.
- **Financial operations:** business liquidity and payment-process continuity as business risks; canonical financial records remain in Finance Core.
- **Reputation and customer trust:** service failure, misleading communication, data incident and unresolved customer harm.
- **Physical and facility:** office access, equipment loss, power, connectivity and local disruption.
- **Continuity and recovery:** inability to sustain or restore critical services within acceptable business limits.

Categories are a practical classification, not a claim that the agency has a mature enterprise risk framework.

## 102.6 Risk register contract

A Risk Record includes:
- stable risk ID, title and plain-language statement;
- category and affected business objective/process;
- cause, uncertain event and potential consequence;
- inherent likelihood/impact assessment;
- existing controls and their evidence references;
- residual likelihood/impact assessment;
- accountable risk owner and supporting roles;
- treatment strategy and linked action/task references;
- status, review date and trigger conditions;
- risk appetite/acceptance reference where approved;
- confidence, assumptions and unknowns;
- source references, classification and audit history.

Risk statement format: **Because [cause/dependency], [event] may occur, resulting in [business consequence].**

Avoid vague entries such as “technology risk” without a concrete event and consequence. Do not turn every routine task or minor issue into a formal risk record.

## 102.7 Assessment methodology and risk appetite

A lightweight assessment may use a 1–5 likelihood scale and a 1–5 impact scale. Definitions must be written in business terms and calibrated to agency size.

Impact dimensions may include:
- customer/service interruption;
- revenue or cash-flow disruption using approved Finance Core evidence;
- operational downtime and recovery effort;
- data confidentiality, integrity or availability;
- contractual/legal exposure;
- reputation and partner trust;
- safety or physical impact.

Assessment must include:
- time horizon;
- scope and affected processes;
- rationale and evidence;
- confidence level;
- velocity/onset where relevant;
- duration and recoverability.

The score is a prioritization aid, not a mathematically precise probability. Do not multiply arbitrary numbers and present the result as objective truth.

Risk appetite and escalation thresholds require explicit owner approval. Until approved, mark them **UNSET** rather than inventing thresholds.

## 102.8 Risk treatment and acceptance

Treatment options:
- **Avoid:** stop or redesign the activity creating unacceptable exposure.
- **Reduce:** implement controls to lower likelihood or impact.
- **Transfer/share:** use contractual or insurance arrangements where appropriate; residual exposure remains.
- **Accept:** explicitly retain the risk within approved authority and review period.

Every treatment plan records:
- selected strategy and rationale;
- target residual exposure;
- actions, owners and deadlines;
- dependencies and expected control effect;
- cost/effort estimate where available;
- approval authority;
- review/expiry date;
- contingency if treatment fails.

Risk acceptance must be explicit, time-bounded where practical and approved by the correct owner. The system must not auto-accept a risk because an action is overdue or a review date has passed.

## 102.9 Internal control catalogue

A Control Record defines:
- control ID, purpose and risk linkage;
- control owner and operator role;
- preventive, detective or corrective type;
- manual, automated or hybrid execution;
- frequency and scope;
- expected evidence and source;
- design status and operating status;
- exception/escalation route;
- reviewer and last-tested date;
- related procedure, task or system reference.

Examples suitable for an agency may include:
- role-based access review for CRM and shared systems;
- verification of critical contact/property data before publication;
- documented handoff for high-value client journeys;
- supplier account recovery and named administrator coverage;
- backup/restore verification by the actual infrastructure owner;
- approval before changing public-facing payment or bank details;
- two-person review for selected high-impact configuration changes.

These are candidate controls, not assertions that they are already implemented.

## 102.10 Control testing and evidence

Control testing checks both:
- **design effectiveness:** would the control reduce the stated risk if performed correctly?
- **operating effectiveness:** is there evidence it was performed consistently during the review period?

A Control Test Record includes:
- control and period under review;
- tester and independence requirement;
- test objective and sample/method;
- evidence references and limitations;
- result: effective, partially effective, ineffective, not tested or not applicable;
- exception/finding reference;
- remediation action and due date;
- reviewer and test history.

A control is not effective merely because a policy document exists. If evidence is unavailable, report “not tested” or “unknown”, not “passed”.

## 102.11 Key Risk Indicators and escalation

A Key Risk Indicator (KRI) is a measurable signal that may indicate increasing exposure. It requires:
- business purpose and linked risk;
- metric definition and canonical source;
- threshold and threshold owner;
- measurement period and data quality caveat;
- response owner and escalation route;
- false-positive/false-negative considerations.

Potential examples, subject to source verification:
- CRM/telephony availability or sustained service degradation;
- proportion of critical leads without an accountable next action;
- supplier service incidents affecting customer operations;
- age of unresolved critical control exceptions;
- number of critical processes without an approved fallback;
- percentage of critical access accounts with verified backup administrators.

Do not invent live monitoring or thresholds. If the source metric is unavailable, use a periodic manual review until an integration is verified. A threshold breach creates a review signal, not an automatic risk acceptance or employee penalty.

## 102.12 Incident and near-miss coordination

Incidents remain canonical in their source system where one exists. WP-10Q links material incidents and near misses to affected risks, controls and continuity plans.

An Incident Reference may include:
- source incident ID and owning system;
- category, severity and business impact;
- detection and resolution status from source;
- affected service/process;
- related risks and controls;
- response decision references;
- post-incident review and lessons reference.

A near miss is a credible event that could have caused harm or disruption but did not. Capturing near misses should support learning, not blame.

WP-10Q does not become an IT helpdesk, cybersecurity response console or customer complaint tracker. Legal, security, privacy and safety incidents follow their authorized specialist response paths.

## 102.13 Business impact analysis (BIA)

BIA identifies which agency processes must continue and what level of interruption is tolerable.

For each critical process, capture:
- process owner and business purpose;
- customers and teams dependent on it;
- peak periods and time sensitivity;
- operational, customer and commercial consequences of interruption;
- minimum people, data, systems and suppliers required;
- manual fallback options and limitations;
- maximum tolerable downtime (MTD), if approved;
- recovery time objective (RTO) and recovery point objective (RPO), only where technically meaningful and verified;
- restoration priority and dependencies;
- review date and evidence.

RTO/RPO are targets, not promises. They must be aligned with actual platform contracts, backup capability and tested restoration evidence. Do not set numbers merely to complete a form.

## 102.14 Critical process and dependency register

Critical dependencies may include:
- CRM and client/property data;
- telephony and messaging;
- website, listing portals and lead capture;
- internet and office connectivity;
- email and identity provider;
- cloud hosting, databases and storage;
- payment/banking access as a business dependency (without duplicating financial records);
- key suppliers, developers and partner services;
- critical roles and delegated backup coverage;
- physical office, devices and power.

A Dependency Record includes owner, service, criticality rationale, dependent processes, supplier/contact reference, contract/support reference, fallback, recovery evidence and review date.

Do not store passwords, API keys, recovery codes or sensitive identity documents in WP-10Q. Secrets remain in an approved secrets manager or provider.

## 102.15 Business continuity plans and manual workarounds

A Continuity Plan defines how a critical process continues during disruption.

Each plan includes:
- activation criteria and authorized decision-maker;
- affected process and dependencies;
- immediate safety/customer-protection priorities;
- communication owner and approved channels;
- manual workaround and minimum operating procedure;
- permitted data capture and reconciliation rules;
- roles and backup coverage;
- supplier escalation contacts by reference;
- restoration sequence and exit criteria;
- post-recovery reconciliation and review.

Manual workarounds must preserve customer confidentiality, data integrity and required approvals. Temporary spreadsheets or paper records require explicit ownership, restricted access, retention and reconciliation into the canonical system after recovery.

## 102.16 Recovery priorities and service restoration

Restoration is prioritized by business impact and dependency order, not by convenience.

A recovery sequence may distinguish:
1. staff safety and secure access;
2. identity and administrator access;
3. connectivity and communication;
4. core customer/lead records;
5. telephony and lead intake;
6. CRM and active deal workflow;
7. website/listing and marketing channels;
8. reporting and non-critical convenience functions.

This is an illustrative dependency sequence, not a verified technical recovery plan. Actual ordering must be determined through BIA and infrastructure/provider evidence.

Recovery records should capture declared outage, owner, provider status reference, workaround activation, restoration confirmation and reconciliation completion. WP-10Q does not execute backups, restore databases or operate infrastructure.

## 102.17 Scenario exercises and continuity testing

Testing options:
- tabletop scenario discussion;
- contact-tree and decision-authority check;
- manual workaround walkthrough;
- restore-evidence review with system owner;
- supplier escalation test;
- controlled recovery exercise where technically safe.

Each exercise records:
- objective and scenario;
- scope, participants by role and date;
- assumptions and excluded systems;
- observed response and decision delays;
- failed or missing dependencies;
- lessons and corrective actions;
- owner and next test date.

Do not perform destructive tests against production systems without explicit technical authorization and a rollback plan. A tabletop exercise does not prove a backup can be restored.

## 102.18 Third-party and supplier dependency risk

For critical suppliers, assess proportionately:
- service criticality and substitutability;
- operational support and escalation route;
- contract/service-level commitments where available;
- data access, hosting and processing exposure;
- account ownership and administrator continuity;
- exit/portability and data export capability;
- supplier incident history from authorized evidence;
- fallback provider or manual workaround;
- renewal and review date.

WP-10K/WP-10L remain the relationship-management owners. WP-10Q references the dependency and risk assessment; it does not duplicate partner CRM, procurement or contract repositories.

## 102.19 People, key-role and succession resilience

Continuity planning should identify critical functions and ensure backup coverage:
- role/function and required access;
- minimum capability needed to continue;
- primary and backup role assignment;
- documented procedure and handover location;
- cross-training or external support dependency;
- access recovery and revocation controls.

This is role-continuity planning, not a judgement of individual value or a hidden employee risk score. Personal circumstances and sensitive HR information must not be stored in ordinary risk records. WP-10N owns development and role capability workflows.

## 102.20 Privacy, security, access and audit

Controls:
- least-privilege access by risk category and business scope;
- separate restricted handling for security, privacy, legal and safety incidents;
- source evidence links with access revalidation;
- minimized customer and employee information;
- no secrets or credentials in risk records;
- audit of risk rating, acceptance, control test, plan activation and export;
- category-specific retention and legal hold where approved;
- no covert monitoring or personal-device surveillance;
- no automated disciplinary, employment or contractual decisions.

Risk register visibility is not automatically agency-wide. Sensitive risk details may be restricted while non-sensitive action summaries remain visible to accountable owners.

## 102.21 Governance, roles and review cadence

Roles may include:
- **Executive Risk Owner** — accountable for framework, appetite and material acceptance.
- **Risk Owner** — monitors a defined risk and treatment plan.
- **Control Owner** — accountable for control design and operation.
- **Control Operator** — performs the control and records permitted evidence.
- **Reviewer/Tester** — evaluates control evidence and exceptions.
- **Continuity Owner** — maintains a critical process continuity plan.
- **Incident Commander/Coordinator** — coordinates an activated response within assigned authority.
- **System/Supplier Owner** — provides verified technical/service recovery information.
- **Administrator** — maintains configuration and access without overriding approval.

Suggested cadence:
- monthly review of material risks and overdue treatments;
- quarterly review of critical controls and dependencies;
- semiannual or annual continuity-plan review based on business change;
- event-driven review after major incident, supplier change, new system or process redesign.

The exact cadence is an owner decision. Meetings and formal approvals remain in Calendar/Decision Center.

## 102.22 Reporting and management dashboard

Potential management views:
- top material risks with rationale and trend;
- risk ownership and review freshness;
- treatment status and overdue actions;
- critical controls not tested or ineffective;
- incidents/near misses linked to recurring risks;
- critical process and supplier dependency coverage;
- continuity plan readiness and exercise outcomes;
- recovery objective confidence and evidence gaps;
- accepted risks approaching review/expiry.

WP-10M remains the canonical management analytics layer. WP-10Q supplies risk definitions, status and authorized references. Reporting must distinguish missing data from low risk and untested controls from effective controls.

No employee leaderboard or individual risk ranking is permitted.

## 102.23 Integration and technical boundaries

Target integrations:
- WP-10H: strategic objective references;
- WP-10P: quality findings, CAPA and process-control weaknesses;
- WP-10I/CRM: customer-impacting incident references;
- WP-10D: approved risk, control and continuity playbooks;
- WP-10N: critical role coverage and training references;
- WP-10O: incident and change communications;
- WP-10M: aggregate risk reporting;
- WP-10K/WP-10L: supplier and partner dependency references;
- Tasks/Calendar: treatment actions, reviews and exercises;
- Decision Center: risk acceptance, response and material approvals;
- identity/authorization: access and role enforcement;
- verified infrastructure/provider tools: service status and recovery evidence, if available.

No direct cross-domain writes. No assumed API, monitoring feed, backup job, restore endpoint, alert provider, secrets manager or incident platform until verified. A future adapter must define ownership, permissions, failure handling and evidence provenance.

## 102.24 Release slices

**Slice 0 — risk and dependency discovery**
- identify existing risk/control/incident records and accountable owners;
- inventory critical business processes, systems and suppliers;
- define taxonomy, assessment guidance and approval authority;
- no runtime or monitoring changes.

**Slice 1 — risk register and treatment**
- create risk metadata contract and owner/review workflow;
- record existing controls and treatment references;
- link actions to canonical Tasks/Calendar and approvals to Decision Center.

**Slice 2 — internal controls and incident linkage**
- control catalogue and evidence status;
- control testing and exception references;
- link incidents/near misses to risks and findings.

**Slice 3 — BIA and continuity plans**
- identify critical processes and dependencies;
- document manual workarounds, restoration sequence and owner contacts by reference;
- mark RTO/RPO only when justified and verified.

**Slice 4 — exercises, supplier resilience and reporting**
- tabletop/recovery exercise records;
- supplier dependency review;
- WP-10M aggregate reporting and WP-10O communication linkage.

## 102.25 Implementation backlog

| ID | Priority | Work item | Exit evidence |
|---|---|---|---|
| RSK-01 | P0 | Audit existing risk, incident, control and continuity records | Current-state source map |
| RSK-02 | P0 | Identify critical agency processes and accountable owners | Critical process inventory |
| RSK-03 | P0 | Inventory critical systems, suppliers and role dependencies | Dependency register baseline |
| RSK-04 | P0 | Define agency risk taxonomy and risk statement format | Approved taxonomy |
| RSK-05 | P0 | Define likelihood, impact, confidence and escalation guidance | Assessment rubric |
| RSK-06 | P0 | Define risk appetite and acceptance authority | Owner-approved appetite/authority matrix |
| RSK-07 | P0 | Define control catalogue and evidence ownership | Control contract |
| RSK-08 | P0 | Define access, privacy, retention and audit requirements | Security/privacy review |
| RSK-09 | P1 | Design risk register, lifecycle and review workflow | Risk record specification |
| RSK-10 | P1 | Design treatment and time-bounded risk acceptance workflow | Treatment/approval contract |
| RSK-11 | P1 | Define control testing and exception workflow | Control test specification |
| RSK-12 | P1 | Define KRI semantics and verified source requirements | KRI dictionary |
| RSK-13 | P1 | Define incident/near-miss reference and post-incident review | Incident linkage contract |
| RSK-14 | P1 | Complete BIA for selected critical processes | BIA records and evidence |
| RSK-15 | P1 | Define continuity plan and manual workaround templates | Continuity plan contract |
| RSK-16 | P2 | Define recovery dependency sequence and objective validation | Recovery readiness matrix |
| RSK-17 | P2 | Define tabletop and recovery exercise workflow | Exercise plan and review format |
| RSK-18 | P2 | Define critical supplier resilience review | Supplier dependency assessment |
| RSK-19 | P2 | Define WP-10M reporting and WP-10O communication integration | Governed integration contracts |
| RSK-20 | P2 | Produce implementation readiness and owner decision pack | Release readiness decision |

## 102.26 Acceptance scenarios

Specification only; NOT RUN.

1. Every material risk has a clear event, cause and business consequence.
2. Every material risk has an accountable owner and review date.
3. Risk assessments distinguish verified evidence, assumptions and unknowns.
4. Risk scores are presented as prioritization aids, not objective certainty.
5. Risk appetite and escalation thresholds remain UNSET until approved.
6. Risk acceptance requires an authorized, recorded decision.
7. Accepted risks have rationale, owner and review/expiry date.
8. Overdue treatment actions do not automatically accept or close a risk.
9. Every control has purpose, owner, frequency and evidence expectation.
10. Control design effectiveness is distinguished from operating effectiveness.
11. Missing evidence is reported as unknown/not tested, not passed.
12. Control exceptions link to findings or canonical corrective actions.
13. KRI definitions identify source, owner, period and threshold authority.
14. Unverified metrics are not represented as live monitoring.
15. Threshold breaches trigger review/escalation, not automatic employee penalties.
16. Incidents remain canonical in their source systems.
17. Near misses can be captured without blame-oriented employee scoring.
18. Legal, security, privacy and safety incidents follow authorized specialist paths.
19. BIA records identify process owner, dependencies and business impact.
20. RTO/RPO are not asserted without technical/provider evidence.
21. Critical dependencies have owners, fallback and review metadata.
22. Continuity plans include activation authority, communication and exit criteria.
23. Manual workarounds define access, data protection and reconciliation.
24. Restoration priority is based on BIA and verified dependencies.
25. A tabletop exercise is not treated as proof of successful technical restoration.
26. Destructive recovery tests require explicit authorization and rollback planning.
27. Supplier assessments reference WP-10K/WP-10L without duplicating partner records.
28. Critical-role continuity references roles and backup coverage, not personal risk scores.
29. Sensitive risk evidence is restricted and source permissions are revalidated.
30. Secrets and credentials are never stored in WP-10Q records.
31. WP-10P remains the owner of quality findings and CAPA execution.
32. WP-10M remains the canonical management analytics layer.
33. WP-10O coordinates approved internal incident/change communications.
34. Tasks/Calendar and Decision Center remain canonical for actions and approvals.
35. No covert employee monitoring or individual employee risk ranking is produced.
36. Risk, control, acceptance and plan activation changes are auditable.
37. Retention and export follow approved category-specific policy.
38. Provider outage or missing integration does not create fabricated recovery evidence.
39. WP-10Q does not become a bank-grade GRC, SIEM, helpdesk or finance platform.
40. Implementation readiness requires verified source ownership, permissions, recovery capabilities and approved policies.

## 102.27 Open owner decisions

1. Who is the executive owner of agency risk management?
2. Which business processes are considered critical for the first release?
3. Which risk categories should be included initially, and which can wait?
4. What likelihood and impact definitions are meaningful for this agency?
5. What risk appetite and escalation thresholds should leadership approve?
6. Who may accept residual risk, and which acceptances require owner/director approval?
7. Which controls are mandatory from day one?
8. Who owns access reviews, CRM data quality, public listing accuracy and supplier continuity?
9. Which existing systems are canonical for incident and security event records?
10. Which systems/providers have verified status reporting, backup and recovery evidence?
11. What are the critical agency processes during a disruption: lead intake, client communication, showings, deal progression or other workflows?
12. Which processes can use a manual fallback, and what data/security constraints apply?
13. What outage duration is tolerable for each critical process?
14. Are RTO/RPO targets needed for the first release, and can current providers support them?
15. Who is authorized to activate a continuity plan and declare a return to normal operations?
16. Which supplier relationships require formal resilience reviews?
17. What continuity coverage is needed for critical roles and administrator access?
18. How often should risks, controls and continuity plans be reviewed?
19. Which risk indicators may be shown in management dashboards, and at what aggregation level?
20. What is the minimum useful first release: risk register and treatment, or also control catalogue and critical-process inventory?

## 102.28 Readiness conclusion and next sequence

**Verdict: WP-10Q is a target architecture contract, not an implemented risk or continuity platform.** The recommended first release is deliberately modest: a risk register, accountable owners, treatment actions, critical-process inventory and a small set of high-value controls. Do not begin with automated monitoring, complex scoring or a full enterprise GRC workflow.

Recommended sequence:
1. Complete RSK-01..RSK-08 before selecting production schemas or UI.
2. Resolve owner decisions 1–10, especially executive ownership, appetite and canonical incident/security sources.
3. Identify the agency's genuinely critical processes and their real-world dependencies.
4. Deliver the risk register and treatment workflow with canonical action/decision references.
5. Add control testing and incident linkage after evidence permissions are verified.
6. Complete BIA and manual continuity plans for the highest-impact processes.
7. Test plans with tabletop exercises before claiming operational readiness.
8. Add supplier resilience and aggregate reporting only when owners and sources are confirmed.

**Release boundary:** documentation only. No code, schema, migration, API route, permission, employee record, customer case, risk record, control, incident, continuity plan, task, calendar event, decision, notification, backup, restore operation, monitoring integration, export, test, CI, runtime, browser, database, environment or deployment change is made. All 40 scenarios are NOT RUN. No bank-grade GRC or SIEM is authorized. `main` is untouched.


## Current repository/product status and implementation boundary — 2026-12-24

This work package remains a documentation-only target contract requiring owner review; it is not an implemented KEY OS capability, accepted workflow or approved release scope. Its proposed records, lifecycle, metrics, permissions and integrations must not be inferred from existing CRM, catalogue, task, knowledge, finance or audit source components. Any integration must reuse canonical domain owners and pass separate scope, privacy, security and acceptance gates. The `INTERNAL_ONLY` / `main is untouched` wording above describes the draft's original preparation boundary, not current repository visibility or a current release authorization. Repository visibility is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No implementation or production use is authorized by this document.
# KEY OS — WP-10L Agency Business Development, Strategic Partnerships & Growth Pipeline

**Status:** documentation-only target contract / owner review required / INTERNAL_ONLY.  
**Date:** 2026-12-13.  
**Repository:** `nivsuvorov-wq/Agency`.  
**Parent architecture:** §95 WP-10J Agency Marketing Operations; §96 WP-10K Developer & Partner Relationship Management; WP-10H Goals & Strategic Planning; Marketing Directory; CRM; Decision Center; Tasks/Calendar; Attribution Engine.  
**Purpose:** govern how the agency discovers, qualifies, prioritizes, pursues and converts strategic growth opportunities into approved cooperation profiles managed by WP-10K.  
**Boundary:** this is a business-development pipeline and decision-support layer, not a second CRM, partner directory, marketing campaign manager, contract repository, task engine or finance system.

## 97.1 Executive purpose

WP-10L manages the agency's growth opportunity lifecycle before a partner relationship is established. It gives the owner and business-development team a controlled view of:
- strategic growth hypotheses and target segments;
- candidate developers, referral partners and complementary service partners;
- evidence-backed qualification and fit;
- outreach and negotiation progress through canonical interaction sources;
- proposed value exchange and cooperation concepts;
- internal decision gates, risks, expected capacity and dependencies;
- conversion into an approved WP-10K cooperation profile;
- post-conversion outcomes and learning without duplicating the partner record.

The core unit is a **Growth Opportunity**. An opportunity may concern a new organization, a new region, a new cooperation model, a new property segment, a strategic channel or expansion of an existing partner relationship. It references canonical organization identity when known. It does not own the organization/contact master data.

## 97.2 Scope and explicit non-goals

**In scope**
1. Strategic growth themes, hypotheses and target-segment definitions.
2. Candidate opportunity intake and deduplication against canonical organization identity.
3. Qualification criteria, evidence, confidence and unknown handling.
4. Prioritization based on transparent owner-approved criteria.
5. Business-development pipeline and stage transition governance.
6. Stakeholder mapping through canonical contact references.
7. Value proposition, cooperation concept and negotiation brief.
8. Decision requests, approvals, capacity checks and dependencies.
9. Follow-up orchestration through canonical Tasks, Calendar and Interaction sources.
10. Handoff to WP-10K when cooperation is approved and ready to be managed.
11. Portfolio-level conversion, cycle-time and strategic-fit reporting.
12. Learning loops: won/lost/paused reasons and hypothesis review.

**Explicitly out of scope**
- A second organization, contact or partner database.
- A second lead/deal pipeline for buyers, sellers or property transactions.
- Partner lifecycle, active agreements, commercial-term register or partner health management (WP-10K).
- Campaign, content calendar, paid media execution, lead acquisition or attribution formulas (WP-10J and Attribution Engine).
- Automated prospect scraping, enrichment without lawful basis, cold-email automation, bulk messaging or autonomous negotiation.
- Contract drafting, signature, legal advice or legal approval.
- Budget authorization, spending, commission accounting, agent finance, payments or cash reconciliation.
- Automatic exclusivity, discount, referral-fee, commission or service-level commitments.
- A generic project-management/task/calendar system.
- Unverified market-size estimates, unsupported revenue forecasts or black-box opportunity scores.

## 97.3 Canonical source boundaries

| Data | Canonical source | WP-10L role |
|---|---|---|
| Organization identity and aliases | Marketing Directory / canonical organization registry | Reference candidate identity; flag duplicate/unknown for resolution |
| People and business contacts | Canonical CRM/contact identity | Reference only; no shadow contact store |
| Existing partner status, cooperation and terms | WP-10K | Read authorized summaries; route expansion proposal to WP-10K |
| Buyer/seller/client leads and property deals | CRM | No duplicate pipeline; link only where a strategic opportunity genuinely references an authorized CRM outcome |
| Campaigns and channel operations | WP-10J | Link approved campaign evidence; no campaign execution |
| Goals, strategic themes and key results | WP-10H | Align opportunity to approved goal/version; do not redefine target metrics |
| Property/project and supply evidence | Real Estate Catalog | Link source and freshness; no inventory mutation |
| Tasks, meetings and reminders | Tasks and Calendar | Create/link through canonical commands only |
| Calls, emails and meetings actually held | Canonical Interaction/Communication sources | Timeline references, not duplicate interaction records |
| Approval and strategic decisions | Decision Center / owner decision register | Create decision request and reference outcome |
| Procedures and templates | WP-10D Knowledge Base | Link current approved playbooks |
| Marketing attribution | Marketing Attribution Engine | Display authorized model/version outputs only |
| Finance and economics | Finance Core | Read-only permitted summaries; no local ledger or spend action |

When a canonical source is absent or not accessible, the UI must state **unknown / not configured / not verified** and create a review requirement where appropriate. It must not manufacture a local copy to fill the gap.

## 97.4 Opportunity taxonomy and portfolio structure

Opportunity types:
- **new_developer** — first cooperation exploration with a developer organization;
- **new_partner** — first cooperation exploration with a referral, service or ecosystem partner;
- **existing_partner_expansion** — new project, geography, segment or cooperation scope for a WP-10K partner;
- **new_region** — market/geography expansion hypothesis;
- **new_segment** — new property or client segment;
- **new_channel** — strategic distribution/referral/channel hypothesis, excluding campaign execution;
- **new_service_model** — proposed service or operating-model extension;
- **strategic_alliance** — multi-party or long-horizon cooperation concept.

Each opportunity has a stable ID, type, concise title, hypothesis, owner, sponsor, strategic-goal reference, target segment/geography, canonical organization reference where known, source/provenance, stage, priority rationale, evidence set, assumptions, dependencies, next decision, next action reference, created/updated timestamps and version.

An opportunity may reference several organizations only for a clearly defined multi-party alliance. Otherwise one primary target organization is required before qualification. Existing partner expansion must reference the WP-10K relationship and cooperation scope; it must not create a duplicate candidate organization.

## 97.5 Lifecycle and stage gates

Proposed pipeline:
1. **captured** — a growth hypothesis or candidate is recorded with source and owner;
2. **triage** — duplicate check, opportunity type and strategic relevance are reviewed;
3. **research** — evidence gathering, identity clarification and market/operational discovery;
4. **qualified** — minimum qualification evidence and a plausible mutual-value hypothesis exist;
5. **engagement_ready** — sponsor, contact path, value proposition and approved outreach approach are ready;
6. **engagement** — authorized human interaction is underway and canonical interaction evidence exists;
7. **discovery** — needs, constraints, authority, fit and cooperation options are being clarified;
8. **proposal** — a non-binding cooperation concept is prepared and submitted through authorized channels;
9. **negotiation** — scope and commercial terms are discussed; no unapproved commitment may be represented as agreed;
10. **decision_pending** — internal approval or partner decision is outstanding;
11. **handoff_ready** — approval and minimum handoff evidence exist for WP-10K;
12. **converted** — canonical WP-10K cooperation profile is created and linked;
13. **paused** — temporarily suspended with owner, reason and review date;
14. **disqualified** — fails qualification with reason and evidence;
15. **lost** — partner or agency declined, or opportunity was not selected;
16. **closed_no_action** — duplicate, obsolete or superseded hypothesis closed with a traceable reason.

Stage transitions are explicit commands requiring capability, expected version, actor, timestamp, reason and required evidence. No stage is inferred from an email subject, task completion, verbal promise or proposal upload. Reopening a closed opportunity creates an audited transition and requires a reason. A converted opportunity remains historically visible but stops being the operational owner of the partner relationship.

## 97.6 Qualification framework

Qualification is a structured evidence review, not an arbitrary score. Dimensions:
- **strategic fit:** alignment with approved WP-10H goals, geography and target segment;
- **mutual value:** credible benefit to the agency and the prospective partner;
- **supply/product relevance:** fit with actual catalogue coverage and client demand evidence;
- **access and authority:** a legitimate path to an authorized decision-maker or representative;
- **operational feasibility:** team capacity, process readiness, data quality and support requirements;
- **commercial plausibility:** indicative economics with explicit assumptions and source; no promise or approved term implied;
- **reputation and integrity:** proportionate, lawful due diligence and evidence quality;
- **risk and dependency:** concentration, exclusivity, conflicts, compliance, data/privacy and execution risks;
- **time horizon:** realistic decision and implementation window;
- **evidence confidence:** source authority, freshness, independence and completeness.

For each dimension record status **supported / partially_supported / unknown / contradicted / not_applicable**, evidence references, reviewer, date and explanation. Unknown is not treated as zero or as a negative fact. Contradictions remain visible. Qualification policy must specify mandatory dimensions and thresholds; until approved, no numeric score or automated pass/fail is permitted.

## 97.7 Prioritization and capacity

A prioritized view may use owner-approved criteria such as strategic alignment, evidence confidence, potential mutual value, urgency, feasibility, risk, opportunity cost and resource demand. The interface must expose each factor and rationale. No black-box composite score or automatic ranking may determine pursuit.

Capacity planning is a decision-support summary: estimated staff roles, time window, operational dependencies and opportunity cost. Estimates are labelled as estimates with author, date and assumptions. It must not become timesheet, payroll, agent finance or project resource execution. Capacity constraints can recommend defer/sequence, but only an authorized owner decides.

Priorities: **P0 strategic / time-sensitive**, **P1 high potential**, **P2 exploratory**, **P3 parked**. Priority changes require rationale and audit. A priority label does not authorize spending or outreach.

## 97.8 Market and opportunity evidence

Evidence can include official developer/project sources, public market information, partner-supplied materials, canonical catalogue records, approved campaign/CRM outcomes, internal operating data and documented discovery. Each item stores source reference, source type, captured date, observed period, geography/segment, author, confidence, verification status, relevant excerpt/claim and next review date where freshness matters.

Evidence controls:
- distinguish fact, partner claim, internal estimate, hypothesis and opinion;
- distinguish current verified fact from stale or time-bounded information;
- retain source and observation date;
- avoid duplicate evidence copies where canonical source links exist;
- preserve contradictory evidence and review outcome;
- do not infer market share, market size, developer solvency, demand or conversion from anecdote;
- no automated scraping or personal-data enrichment is enabled by this specification.

A growth hypothesis states: target, problem/opportunity, proposed mechanism, expected outcome, assumptions, disconfirming evidence, test/validation approach, owner, review date and linked WP-10H goal. It can be rejected or revised; the system must not turn a hypothesis into an approved strategy by repetition.

## 97.9 Value proposition and proposal workspace

The opportunity brief may contain:
- partner's evidenced context and stated needs;
- agency capabilities relevant to the opportunity;
- proposed cooperation scope and operating model;
- mutual value hypothesis and assumptions;
- responsibilities and handoff concept;
- property/client segment and geography;
- indicative commercial model clearly marked non-binding;
- implementation prerequisites and capacity impact;
- known risks, dependencies and unresolved questions;
- source-backed proof points and relevant case references;
- requested next decision and review date.

Proposal versions are immutable once submitted; corrections create a new version. External submission must be a human-authorized action through an approved communication channel. A generated proposal is a draft, not a commitment. The system must prevent language or status labels that imply approved commission, exclusivity, guaranteed lead volume, inventory access, marketing spend or service levels unless the appropriate approvals and evidence exist.

## 97.10 Outreach, engagement and negotiation boundaries

WP-10L coordinates human-led engagement:
- contact path references canonical contact identity;
- outreach plan records purpose, intended recipient role, channel and owner;
- actual outreach and responses link to canonical Interaction/Communication sources;
- meeting scheduling and follow-up use Calendar/Tasks;
- discovery notes distinguish partner statements from internal interpretation;
- negotiation records link each material point to its source, status and reviewer;
- no external action is initiated automatically by a stage transition.

No cold-call automation, bulk email, unsolicited messaging, automated social outreach, autonomous agent negotiation or unapproved data enrichment is introduced. Consent, lawful basis, channel rules, suppression and opt-out requirements remain governed by the relevant privacy/communication policies.

## 97.11 Existing partner expansion

For an existing WP-10K partner, WP-10L creates an **expansion opportunity reference** linked to the canonical organization and relationship/cooperation profile. It may explore a new project, region, client segment, referral arrangement or service model.

When converted:
- WP-10K remains owner of the partner identity and relationship history;
- the new cooperation scope is added through WP-10K's governed lifecycle;
- commercial terms use WP-10K's versioned terms register and approvals;
- property/project references remain canonical catalogue links;
- campaigns remain WP-10J records;
- the growth opportunity records conversion outcome and source IDs, then becomes read-only historical context except for permitted closure annotations.

## 97.12 Decision gates and governance

Decision gates:
- **G0 — intake accepted:** opportunity has owner, type, source and no unresolved duplicate.
- **G1 — research authorized:** scope, lawful evidence sources and timebox are approved where required.
- **G2 — qualification accepted:** mandatory dimensions reviewed; unknowns and risks explicit.
- **G3 — engagement authorized:** human owner, sponsor, contact path and approved value proposition exist.
- **G4 — proposal authorized:** proposal scope and any indicative commercial language reviewed under policy.
- **G5 — commercial approval:** material terms routed to authorized agency owner and, where required, legal/finance reviewers. Approval does not execute payment or create a contract.
- **G6 — handoff accepted:** WP-10K confirms that organization identity, cooperation scope, approval references and required evidence are sufficient to create/manage the relationship.

Decision Center is authoritative for approvals. Each gate references a decision ID, policy version, approver, decision time, conditions and expiry/review date. The same person cannot both originate and approve a material commitment where separation of duties applies. Rejected/conditional decisions remain auditable.

## 97.13 Conversion and handoff to WP-10K

A conversion command must be idempotent and create a linked handoff request, not duplicate the partner. Minimum handoff package:
- canonical organization ID or an explicit unresolved-identity exception accepted under policy;
- opportunity ID and type;
- proposed relationship/cooperation scope;
- named internal relationship owner;
- partner contact references and authority evidence where known;
- approved decision references and conditions;
- proposal and negotiation history references;
- versioned commercial terms evidence and current status;
- risks, open questions, dependencies and commitments;
- source links and provenance;
- effective-date expectations and review cadence.

WP-10K accepts or rejects the handoff with reason. A rejected handoff remains in WP-10L and is not labelled converted. Successful conversion stores the canonical WP-10K relationship/cooperation IDs and prevents duplicate handoff on retry. It does not automatically create a contract, campaign, task, CRM lead, property, payment or finance record unless the respective canonical command is separately authorized.

## 97.14 Portfolio dashboards and metrics

Read-only portfolio views:
- **Growth Pipeline:** opportunities by stage, type, owner, priority and age.
- **Strategic Fit:** distribution across approved WP-10H goals, regions and segments.
- **Qualification Coverage:** evidence completeness, unknowns, contradictions and review freshness.
- **Engagement Activity:** canonical interactions, next action, meeting cadence and overdue follow-ups.
- **Proposal & Decision Queue:** proposal versions, approval gates, pending decisions and conditions.
- **Conversion:** qualified-to-engagement, proposal-to-decision, decision-to-WP-10K handoff, win/loss and cycle time.
- **Expansion Portfolio:** existing partner expansion opportunities by linked WP-10K scope.
- **Capacity & Dependencies:** estimated effort, critical dependencies and owner-approved sequencing.
- **Learning Review:** loss/disqualification reasons, hypothesis outcomes and repeated blockers.

Metric definitions must specify event, cohort, denominator, date window, owner, source and calculation version. A missing source is **not available**, not zero. Conversion rates must not mix opportunity types or stages with incompatible definitions. Revenue, margin, commission and ROI must come from authorized Finance/Attribution sources and display reconciliation/attribution status. No local financial formula or forecast is authoritative.

## 97.15 Permissions, audit and data protection

Capabilities are separate:
- create growth hypothesis/opportunity;
- view opportunity within scope;
- edit qualification evidence;
- submit stage transition;
- approve research/engagement/proposal gate;
- prepare proposal draft;
- authorize external submission;
- submit material terms for approval;
- approve material terms under Decision Center policy;
- request WP-10K handoff;
- accept/reject handoff in WP-10K;
- view portfolio aggregates;
- export permitted fields;
- administer taxonomy and qualification policy.

Record scope may be agency-wide, team, assigned owner or explicitly shared. Role labels alone do not grant unrestricted access. Contact details and source documents inherit source-domain permissions. Sensitive due-diligence material, legal issues and personal data remain in restricted canonical domains. Export is minimized, permission-checked and audited. Unknown policy fails closed.

Append-only audit records actor, timestamp, action, opportunity ID/version, stage transition, before/after fields, rationale, evidence references, decision ID, proposal version, handoff IDs and correlation ID. Secrets, credentials, raw email bodies and unnecessary personal data must not be copied into audit events. Corrections create a new version; no silent history rewrite.

## 97.16 Operating cadence

- Weekly: P0/P1 opportunities, stage aging, next decisions, overdue actions and material blockers.
- Monthly: qualification quality, proposal conversion, source freshness, owner capacity and partner handoff outcomes.
- Quarterly: strategic themes, region/segment coverage, lost/disqualified patterns, opportunity cost and alignment to WP-10H.
- At each material stage gate: confirm evidence, authority, risks, resource demand and decision conditions.
- After conversion or loss: conduct a concise learning review without duplicating WP-10K partner-health or WP-10I client complaint records.

The business-development owner maintains pipeline hygiene; the strategy owner maintains strategic hypotheses; the agency owner approves priorities and material commitments; domain stewards maintain canonical identity, CRM, catalogue, campaign, finance and attribution sources.

## 97.17 Reliability and integration requirements

- Stage-transition and handoff commands require idempotency keys, expected version and correlation ID.
- Duplicate candidate detection uses canonical identity and review queue; no fuzzy auto-merge.
- Concurrent updates use optimistic concurrency; stale writes return a conflict and require reload.
- External provider integrations are not assumed. Provider selection, credentials, legal basis, security review and acceptance are separate gates.
- Webhook or import ingestion, if later approved, requires authentication, replay protection, idempotency, quarantine, retry and reconciliation.
- Evidence links must resolve under current access policy; broken links show unavailable rather than stale copied content.
- Dashboard read models must disclose freshness and partial coverage.
- No workflow automation may send outreach, approve terms, create commitments or convert opportunities without an explicit authorized human command.
- Retention, correction, access and deletion follow applicable privacy policy and record class; legal hold overrides routine disposal where required.

## 97.18 Implementation backlog

| ID | Priority | Work item | Exit evidence |
|---|---|---|---|
| BDP-01 | P0 | Define growth opportunity taxonomy and canonical ownership boundaries | Taxonomy and source map |
| BDP-02 | P0 | Define opportunity identity, version and duplicate-candidate policy | Identity/version contract |
| BDP-03 | P0 | Approve lifecycle stages, transitions and terminal states | State machine and transition matrix |
| BDP-04 | P0 | Define owner, sponsor, team scope and permissions | RACI and access matrix |
| BDP-05 | P0 | Define qualification dimensions and unknown/contradicted semantics | Qualification policy |
| BDP-06 | P0 | Define evidence provenance, confidence and freshness rules | Evidence schema |
| BDP-07 | P0 | Define priority and capacity model without black-box scoring | Transparent prioritization policy |
| BDP-08 | P0 | Define stage gates and Decision Center integration | Gate/decision contract |
| BDP-09 | P0 | Define outreach and external-submission human authorization | Communication boundary contract |
| BDP-10 | P0 | Define WP-10K conversion and handoff acceptance | Handoff API/contract |
| BDP-11 | P1 | Map existing-partner expansion to WP-10K cooperation scopes | Expansion reference model |
| BDP-12 | P1 | Define value proposition and proposal versioning | Proposal lifecycle spec |
| BDP-13 | P1 | Define strategic goal linkage to WP-10H | Goal reference contract |
| BDP-14 | P1 | Define canonical interaction, task and calendar references | Activity composition spec |
| BDP-15 | P1 | Define market evidence sources and lawful research boundary | Research/source policy |
| BDP-16 | P1 | Define pipeline, conversion and cycle-time metric semantics | Metric dictionary |
| BDP-17 | P1 | Design portfolio, gate, qualification and learning dashboards | Read-model/UX spec |
| BDP-18 | P1 | Define privacy, retention, restricted evidence and export policy | Data governance review |
| BDP-19 | P2 | Define migration of existing growth spreadsheets and pipeline notes | Provenance migration plan |
| BDP-20 | P2 | Define provider/integration readiness and reconciliation playbook | Integration readiness pack |

## 97.19 Acceptance scenarios

Specification only; NOT RUN.

1. A growth opportunity has a stable ID, owner, type, source and version.
2. A new developer candidate references canonical organization identity or is explicitly unresolved.
3. Existing partner expansion references WP-10K and does not create a duplicate organization.
4. Duplicate candidates are routed to identity review; no automatic merge occurs.
5. Contacts are canonical references; no shadow contact database is created.
6. Opportunity stages follow the approved transition graph and reject unauthorized transitions.
7. Every material transition checks expected version and records actor, time and rationale.
8. A proposal upload or email does not automatically advance an opportunity stage.
9. A closed opportunity cannot be silently reopened or overwritten.
10. Qualification records supported, partial, unknown, contradicted and not-applicable states distinctly.
11. Unknown evidence is not treated as zero or a negative finding.
12. Every qualification claim carries source, capture date, reviewer and confidence.
13. Contradictory sources remain visible and require human review.
14. No numeric qualification score is exposed before its policy and calculation are approved.
15. Priority shows transparent criteria and rationale; no black-box ranking determines pursuit.
16. Capacity estimates are labelled as estimates and do not create payroll, timesheet or finance records.
17. Strategic alignment references an approved WP-10H goal/version.
18. Research sources and collection methods comply with the approved privacy and lawful-use policy.
19. No automated scraping or personal-data enrichment is activated by this specification.
20. Outreach requires an authorized human and approved communication channel.
21. Actual interactions reference canonical communication records and are not duplicated locally.
22. Planned outreach is distinct from attempted, sent, delivered, read and replied states.
23. Meeting and follow-up work uses canonical Calendar and Tasks.
24. A completed internal task does not imply a partner decision or commitment.
25. Proposal versions are immutable after submission; corrections create a new version.
26. Indicative economics are visibly non-binding and carry assumptions/source.
27. No unapproved exclusivity, commission, fee, guaranteed volume or spend commitment can be represented as approved.
28. Material terms route through Decision Center and configured separation of duties.
29. Approval does not create a signed contract, payment, commission allocation or bank movement.
30. Handoff requires the minimum package and a valid idempotency/version check.
31. WP-10K can accept or reject handoff with an auditable reason.
32. Successful conversion stores canonical WP-10K IDs and retry does not create a duplicate relationship.
33. A rejected handoff does not mark the opportunity converted.
34. After conversion, WP-10K owns ongoing partner relationship and terms; WP-10L retains historical opportunity context.
35. Campaign execution remains in WP-10J; WP-10L cannot launch or modify campaigns.
36. Buyer/seller CRM pipeline remains canonical; WP-10L does not create duplicate client leads or deals.
37. Property and project references resolve to the canonical catalogue; no inventory mutation is possible.
38. Dashboard metrics disclose cohort, denominator, period, source, calculation version and freshness.
39. Missing or partial data is not displayed as zero; source permissions are rechecked on drill-down/export.
40. WP-10L creates no second CRM, partner directory, campaign manager, attribution engine, contract repository, task/calendar engine or finance ledger.

## 97.20 Open owner decisions

1. Which opportunity types are included in the first controlled release: developers only, or all strategic partner categories?
2. Who owns business development and who is the executive sponsor for strategic opportunities?
3. Which canonical organization registry is authoritative today, and who resolves duplicate candidates?
4. Which geography and property/client segments are in the first strategic focus?
5. Which WP-10H goals and key results must every P0/P1 opportunity reference?
6. Which qualification dimensions are mandatory before engagement?
7. What evidence freshness windows apply to market, developer, project and commercial claims?
8. Is a minimum mutual-value brief required before first external engagement?
9. Which roles may approve research, engagement, proposal submission and negotiation?
10. Which communications require prior owner approval, and which may be sent by a delegated relationship owner?
11. Which proposal templates and non-binding disclaimers are approved?
12. Which commercial terms always require owner, legal or finance review?
13. What capacity constraints or opportunity-cost thresholds trigger escalation?
14. How should multi-party alliances and consortium opportunities be represented?
15. What constitutes a qualified opportunity for conversion reporting?
16. Which terminal reasons and loss/disqualification taxonomy are required?
17. Which conversion metrics are needed, and what cohort/denominator definitions apply?
18. Who accepts WP-10K handoffs and what evidence is mandatory by cooperation type?
19. Which historical spreadsheets/notes may be migrated, and what provenance is required?
20. What review cadence and retention policy apply to dormant or closed opportunities?

## 97.21 Readiness conclusion and next sequence

**Verdict: WP-10L is a target architecture contract, not an implemented or operationally accepted business-development module.** The safest first slice is a governed opportunity register with canonical organization references, transparent qualification evidence, versioned stage transitions, owner/sponsor, Decision Center gates and an idempotent handoff request to WP-10K.

Recommended sequence:
1. Resolve BDP-01..BDP-08 and the owner decisions governing taxonomy, stage gates, qualification and permissions.
2. Audit Marketing Directory, CRM contacts, WP-10K partner references and WP-10H goal identifiers; reuse canonical IDs.
3. Approve evidence provenance, freshness and lawful research boundaries.
4. Define human authorization for outreach and proposal submission before any communication integration.
5. Implement the opportunity lifecycle and Decision Center references only after the canonical source and permissions are proven.
6. Prove WP-10K handoff acceptance, idempotency and rejection/retry behavior.
7. Add portfolio metrics only after event definitions, denominators, cohort rules and data permissions are approved.
8. Consider migration or external integrations only after privacy, credentials, security and reconciliation acceptance.

**Release boundary:** documentation only. No source code, schema, migration, route, permission, UI, opportunity record, organization, contact, campaign, lead, deal, property, inventory state, proposal sent externally, contract, task, interaction, decision, finance event, payment, employee record, provider, credential, test, CI, runtime, browser, database, environment, export or deployment change is made. All 40 scenarios are NOT RUN. Agent finance remains DEFERRED. WP-09P/Q/R gates remain open, Gate B remains closed, release remains INTERNAL_ONLY / NOT_RELEASE_READY, and `main` is untouched.


## Current repository/product status and implementation boundary — 2026-12-24

This work package remains a documentation-only target contract requiring owner review; it is not an implemented KEY OS capability, accepted workflow or approved release scope. Its proposed records, lifecycle, metrics, permissions and integrations must not be inferred from existing CRM, catalogue, task, knowledge, finance or audit source components. Any integration must reuse canonical domain owners and pass separate scope, privacy, security and acceptance gates. The `INTERNAL_ONLY` / `main is untouched` wording above describes the draft's original preparation boundary, not current repository visibility or a current release authorization. Repository visibility is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No implementation or production use is authorized by this document.
# KEY OS — Donor Evaluation Register

**Purpose:** evidence register for external repositories, packages, standards and reference implementations.  
**Authority:** research register only; Release Control determines implementation order.

## Decision vocabulary

- DISCOVERED — candidate found, not verified.
- PROVENANCE_CHECKED — upstream identity, license and maintainer signals inspected.
- TECHNICALLY_REVIEWED — architecture, tests, security and integration model reviewed.
- POC_REQUIRED — plausible fit, isolated proof needed.
- ADOPT — approved for bounded integration under an explicit Release Control item.
- ADAPT — selected patterns or a small component will be adapted.
- DEFER — useful possibility, not justified by current scope.
- REJECT — unsuitable, with rationale.
- REPLACED — superseded by a better candidate or decision.

## Required candidate record

| Field | Evidence required |
|---|---|
| Capability/problem | Exact requirement and current canonical owner |
| Upstream | Project URL and exact identity |
| Version/revision | Release, tag or commit and review date |
| License | SPDX identifier and compatibility analysis |
| Provenance | Maintainers, organization, release history, security policy |
| Health | Maintenance, issue/PR responsiveness, bus-factor signals |
| Security | Advisories/CVEs, dependency scan, threat model, permissions |
| Architecture | Runtime, data model, APIs, extension points |
| Tests | Test types, quality signals, reproducibility, known limits |
| Fit | Functional, technical and operational fit |
| Integration | Dependency, adapter, service, pattern-only or code-port |
| Data impact | Schema, migration, export, retention, privacy, residency |
| Exit strategy | Rollback, data portability, replacement path |
| Cost | Hosting, support, upgrades, engineering and operations |
| Decision | Adopt/adapt/defer/reject, rationale and approver |
| Evidence | Links, exact files, PoC branch/commit and test results |

## Scoring rubric

Score each category 0–5 with rationale. A score is not automatic approval.

- Functional fit (20%)
- Security and supply-chain posture (20%)
- Maintainability and project health (15%)
- Architectural compatibility (15%)
- Test and verification quality (10%)
- Operational/total cost (10%)
- Reversibility and exit cost (10%)

Hard rejection: incompatible or unclear license; untrusted provenance; unmitigated critical vulnerability; unsafe credential/data handling; no viable update/exit strategy; incompatible data residency; unacceptable operational dependency.

## Initial research domains

Identity; CRM; backend/API; workflow; tasks/Kanban; finance/ledger; documents; security; testing; operations/observability.

## Initial candidates

No candidate is approved for adoption by this register. These are research leads, not endorsements or implementation decisions.

| Project / standard | Area | Status | Verify |
|---|---|---|---|
| Keycloak | Identity and access | DISCOVERED | OIDC fit, deployment/upgrades, user lifecycle, MFA, revocation, residency |
| Ory ecosystem | Identity components | DISCOVERED | Component boundaries, licensing, operational complexity |
| Authentik | Identity and SSO | DISCOVERED | OIDC fit, self-hosting, MFA and user lifecycle |
| Twenty CRM | CRM architecture | DISCOVERED | Data model, license, extension points, role scoping, migration |
| ERPNext / Frappe | ERP/CRM patterns | DISCOVERED | Scope, license, domain fit, code vs pattern reuse |
| Plane | Task/project management | DISCOVERED | License, task model, RBAC, API and embedding |
| Temporal | Durable workflows | DISCOVERED | Need threshold, operations, retry semantics, versioning, cost |
| Camunda / Zeebe | Workflow orchestration | DISCOVERED | License/edition, footprint, operational fit |
| TigerBeetle | Financial ledger engine | DISCOVERED | Double-entry semantics, integration and operational fit |
| OpenTelemetry | Observability | DISCOVERED | Minimum instrumentation and export/storage path |
| OWASP ASVS / SAMM | Security standards | DISCOVERED | Mapping to current threat model and acceptance tests |

## Evaluation workflow

1. Start from an evidenced gap or active Release Control requirement.
2. Search official upstream sources first; search GitHub code after project identity is clear.
3. Review canonical implementation before comparing alternatives.
4. Record exact version, license and evidence links.
5. Reject incompatible or unsafe candidates early.
6. Score only the strongest 2–3 candidates.
7. Create an isolated PoC only when it answers a concrete decision.
8. Record decision and residual risks.
9. If integration is justified, sequence it in Release Control before changing runtime paths.

## Initial guardrail

The first-agency 10-agent MVP is not a mandate to replace authentication, CRM or backend. Preserve green focused acceptance. Research must identify gaps and future options, not manufacture replacement work.

# KEY OS — donor and engineering-skills execution plan

**Date:** 2026-12-26  
**Status:** ACTIVE EXECUTION PLAN — subordinate to Release Control  
**Target:** KEY OS first-agency product for 10 agents  
**Branch:** `feat/agent-provisioning-clean-main` / PR #219  
**Owner:** engineering orchestrator

## 1. Why this plan exists

The agreed strategy is not "make the current tests green and stop". It is to improve the way KEY OS is built by combining:

1. reusable engineering skills and disciplined implementation workflows;
2. evidence-based donor research and selective transfer of proven behavior;
3. a controlled pilot proving that a donor or skill improves a real KEY OS capability;
4. measured integration, verification and recursive improvement;
5. delivery of the first-agency MVP without replacing the existing product architecture.

Recent work over-focused on CI failure classification. That work remains necessary release evidence, but it must not displace the donor/skills workstream. This plan restores that priority explicitly.

## 2. Authority and non-negotiable boundaries

- Release Control remains the sole authority for active task order, blockers, acceptance and release status.
- This plan describes the execution method and candidate sequence; it does not create an independent backlog or authorize production changes.
- KEY OS remains the only product. No parallel CRM, big-bang rewrite, full donor fork or architecture replacement.
- Event Core remains the canonical owner of CRM business rules and PostgreSQL data; Local Admin remains UI/BFF.
- Preserve the current Node/PostgreSQL runtime and the first-agency scope (10 agents) unless a measured ADR proves otherwise.
- No tests may be deleted, skipped, filtered, quarantined or weakened to obtain green CI.
- No merge to `main`, production migration, deployment, or use of real customer data without the existing required approval.
- A donor is not approved merely because its demo, star count, registry badge or license looks attractive.

## 3. Strategy: skills and donors are complementary

### 3.1 Skills improve the engineering process

Skills provide repeatable methods for planning, TDD, debugging, security review, donor due diligence and verification. They do not provide runtime product features and cannot override repository instructions or security policy.

### 3.2 Donors provide tested product patterns and implementation evidence

Donors can provide architecture patterns, domain contracts, UI patterns, migration approaches, tests and (only when license and compatibility permit) bounded code components. We compare donor behavior against current KEY OS source before deciding to retain, adapt, integrate, defer or reject.

### 3.3 MVP is the delivery target, not a competing strategy

Donor and skill work must shorten delivery or reduce risk for the 10-agent product. We will not chase full feature parity or add speculative subsystems. CI failures remain a release gate, but broad historical test repair must be scoped to real product value and current architecture.

## 4. Skills execution plan

### S0 — apply the workflow now

Until an external skill is actually installed and activated in a supported coding runtime, apply the compatible methods directly and record that this is methodology adoption, not software installation.

Required workflow for every non-trivial task:

1. establish the exact requirement, scope and source-of-truth files;
2. write a short implementation plan with file ownership, dependencies and verification;
3. inspect current behavior and establish a reproducible baseline;
4. write/identify the failing behavioral test before changing implementation;
5. implement the smallest compatible change;
6. run focused tests, then impacted integration/browser/security checks;
7. conduct independent risk-first review for auth, permissions, secrets, migrations and data integrity;
8. record exact SHA, evidence, residual risk and rollback;
9. update Release Control and relevant first-party playbook.

### S1 — priority external skills

| Skill / source | Use in KEY OS | Current decision | Execution boundary |
|---|---|---|---|
| Superpowers: `using-superpowers`, `brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`, `systematic-debugging`, `dispatching-parallel-agents`, `requesting-code-review`, `verification-before-completion`, `finishing-a-development-branch` | Planning, TDD, debugging, parallel task decomposition, review and branch completion | PRIORITY WORKFLOW CANDIDATE | The ChatGPT Superpowers app was suggested but is not confirmed installed. skills.sh CLI installation is not available in this GitHub-only execution environment. Apply compatible methods manually; do not claim installation. |
| Trail of Bits: `differential-review` | Risk-first review of sensitive diffs, trust boundaries and attack paths | METHODOLOGY CANDIDATE | Review exact source and permissions; do not copy skill text. Trail of Bits repository root is CC BY-SA 4.0; assess attribution/share-alike before redistribution. |
| Trail of Bits: `supply-chain-risk-auditor` | Dependency provenance, advisories, lockfiles, install scripts and upstream health | METHODOLOGY CANDIDATE | Check coverage against actual lockfiles; documented collectors do not cover every ecosystem/lock format. |
| Trail of Bits: `post-patch-validation` | Baseline failure, patched behavior, variants and regression proof | METHODOLOGY CANDIDATE | Execute only in an isolated checkout with pinned inputs and reviewed commands. |
| Vercel Labs: `find-skills` | Discover skills for a specific engineering task | DISCOVERY CANDIDATE | Review the installer and source before any install; no arbitrary skill auto-install. |
| Anthropic: `skill-creator` | Author narrow first-party KEY OS skills | LATER CANDIDATE | Use only to create repository-owned skills with tests, ownership and version history. |

Official discovery references:
- https://www.skills.sh/topic/agent-workflows
- https://www.skills.sh/obra/superpowers/using-superpowers
- https://www.skills.sh/obra/superpowers/writing-plans
- https://www.skills.sh/obra/superpowers/test-driven-development
- https://www.skills.sh/obra/superpowers/systematic-debugging
- https://www.skills.sh/trailofbits/skills/differential-review

### S2 — first-party skill pack

Create or refine small, composable repository-owned procedures for:
- donor evaluation and license/security triage;
- API contract and vertical-slice implementation;
- PostgreSQL migration and data-integrity review;
- agent/manager permission-scope testing;
- browser acceptance and evidence capture;
- CI failure diagnosis and regression repair;
- release readiness, backup/restore and rollback.

Each must include purpose, prerequisites, inputs, exact steps, expected outputs, failure handling, safety boundaries, verification cases, owner and version history. Do not copy external skill prose.

## 5. Donor shortlist and first-pass disposition

| Donor | Best contribution | Compatibility / risk | Initial disposition |
|---|---|---|---|
| NextCRM — https://github.com/pdovhomilja/nextcrm-app | PostgreSQL CRM domain patterns, record/activity audit, role and permission boundaries, document access, plugin/MCP contracts, tests and operational documentation | MIT license. Current stack is Next.js 16 / React 19 / Prisma 7 / Better Auth / Inngest; KEY OS uses Event Core + Local Admin and a different auth/runtime composition. Whole-app transplant would be a rewrite and is rejected. | PRIORITY SOURCE REVIEW. Transfer behavioral contracts and bounded patterns; code reuse only after file-level license/dependency/security review and adapter/compatibility proof. |
| Atomic CRM — https://github.com/marmelab/atomic-crm | React CRM UI patterns: lists, forms, filters, task/activity presentation, deal boards, component composition and accessibility | MIT license. Built on React, shadcn/ui and Supabase/react-admin-oriented stack. KEY OS UI is not a Supabase application; do not import its data/auth/backend assumptions. | PRIORITY UI DONOR REVIEW. Compare concrete components and interactions; adapt only isolated UI patterns/components that fit current Local Admin without introducing Supabase or a parallel data layer. |
| Twenty — https://github.com/twentyhq/twenty | Mature CRM interaction, metadata, saved views, relations, record pages and permission concepts | Mostly AGPLv3 with some enterprise-marked commercial files; direct source reuse has material legal obligations. | PATTERN/CONTRACT REFERENCE ONLY pending legal review; no code copy or dependency. |
| Topnlab | Real-estate agency vocabulary and operating flows: buyer order, property, service request, publication, calls, team and reporting | Proprietary product; available evidence is public manual/API extracts and third-party integrations, not its proprietary source or a live account. | DOMAIN REFERENCE ONLY. Mark unknown where evidence is absent; do not infer internal implementation. |
| Existing KEY OS implementation | Already integrated domain code, migrations, BFF and tests | Primary compatibility and maintenance baseline | PRESERVE FIRST. Donors must demonstrate a specific gap or a superior bounded implementation. |

### Donor evaluation gates

Every candidate is reviewed against:
- exact upstream commit/release and repository identity;
- license of the actual files and transitive dependencies;
- maintainer/release health, security policy and advisories;
- architecture, runtime, database, auth and data model;
- test quality and ability to reproduce relevant behavior;
- permission boundaries, secrets and personal-data handling;
- migration/data portability, rollback and exit strategy;
- integration cost, local divergence and ongoing maintenance cost.

Score functional fit (20%), security/supply chain (20%), maintenance (15%), architecture compatibility (15%), tests (10%), total cost (10%) and reversibility (10%). A score never overrides a hard rejection.

## 6. Implementation phases and gates

### Phase A — establish the baseline (first)
- Read current Release Control, Implementation Catalog, Source Manifest, product guardrails and relevant module tests.
- Map the 10-agent MVP flows to exact UI → BFF → Event Core → repository → PostgreSQL → tests.
- Reuse the current inventory; do not repeat broad audits already recorded.
- Output: a gap map with source paths, acceptance evidence and unknowns.

**Exit:** each candidate capability is mapped to a canonical KEY OS owner and a specific evidenced gap or explicit no-gap result.

### Phase B — donor and skill source review
- Review NextCRM and Atomic CRM source at pinned upstream revisions, starting with their CRM UI/data-access/authorization/activity/task/test paths.
- Reconcile with existing Twenty and Topnlab audits; do not repeat them.
- Review the Superpowers skill source and the selected Trail of Bits skill source, including scripts, referenced files, license and tool requirements.
- Output: file-level donor crosswalk and skill catalogue entries with provenance and risk.

**Exit:** each candidate is ADAPT / PATTERN-ONLY / DEFER / REJECT with reasons; no unresolved license or security ambiguity for anything proposed for code reuse.

### Phase C — choose one bounded pilot
Select the highest-value, lowest-risk evidenced gap. Candidate pilot areas:
1. Atomic CRM UI interaction/component pattern against current Local Admin CRM UI;
2. NextCRM record/activity/permission contract against Event Core;
3. one reusable skill procedure (TDD, donor review or post-patch validation) against a real KEY OS task.

Do not run multiple pilots against the same files or database.

**Exit:** a written pilot spec, exact files, baseline test, expected improvement, rollback and reviewer criteria.

### Phase D — isolated proof
- Implement in a dedicated feature branch/isolated harness, never directly in main.
- Preserve existing APIs and data ownership unless a reviewed ADR says otherwise.
- Prove behavior with unit/contract/browser tests and security-negative paths.
- Measure implementation effort, feedback time, defects/rework and maintainability.
- Compare donor-derived result to the original baseline.

**Exit:** measurable improvement with no security, behavior, test or operational regression; otherwise revert and record REJECT/DEFER.

### Phase E — controlled integration
- Integrate only the pilot that passed.
- Add migration only when required and approved under existing migration rules.
- Pin dependencies and record update/rollback strategy.
- Update Implementation Catalog, donor register, skill catalogue and Release Control.

**Exit:** exact-head focused and impacted regression evidence passes; independent review complete.

### Phase F — repeat and optimize
- Select the next capability by evidence and expected value.
- Keep a maximum of 10 independent test lanes only where runner capacity and isolation support it.
- Track lead time, queue time, diagnosis time, fix-to-pass time, rework, recurrence and donor/skill maintenance cost.
- Stop adding tools when the measured net benefit disappears.

## 7. Immediate ordered work (Release Control must mirror this)

1. **D1 — NextCRM source review:** inspect exact source paths for CRM entities, activity/timeline, authz, audit log, repository/data access, tests, migrations and plugin/MCP boundaries. Record upstream SHA and file-level crosswalk.
2. **D2 — Atomic CRM source review:** inspect list/table, filters, forms, tasks, activity timeline, deal board, component registry, tests and dependencies. Record reusable UI patterns separately from backend assumptions.
3. **S1 — Superpowers workflow review:** inspect complete upstream skill instructions and dependencies for planning, TDD, debugging, execution, review and verification. Apply compatible process manually while activation remains unavailable.
4. **S2 — Trail of Bits skills review:** source-review differential-review, supply-chain-risk-auditor and post-patch-validation; record commands, data access, licensing and sandbox requirements.
5. **P1 — select one pilot:** compare donor crosswalks to current MVP gaps and choose one bounded, reversible pilot.
6. **P2 — execute pilot with TDD and independent review.**
7. **R1 — continue product/release verification:** keep existing focused MVP acceptance and unresolved broad regression as release evidence; do not let CI archaeology consume the donor/skills workstream.

## 8. Definition of done for this strategy

- Donor and skill candidates have pinned provenance, license and security review.
- A source-to-source crosswalk identifies what KEY OS already has, what is missing, what is stronger and what should not be imported.
- At least one bounded pilot has a baseline, measurable result, tests and rollback.
- Any adopted code/dependency has an explicit license decision, owner, version policy, security monitoring and exit path.
- First-party skills are documented, tested and versioned.
- Release Control reflects the next concrete action and evidence.
- No unsupported claim of installed skills, copied donor code, test success or production readiness.

## 9. Current execution status (2026-12-26)

- Existing Engineering Transformation Plan, Skills Governance, Donor Evaluation Register and Recursive Engineering Playbook are present and linked from the documentation index.
- Earlier G382/G383 work already recorded Keycloak, Twenty, Temporal, TigerBeetle, Authentik, OpenFGA, OPA, OpenTelemetry, Frappe CRM, ERPNext and MinIO findings. This plan does not restart that research.
- New first-pass candidates identified for this execution: NextCRM (MIT, PostgreSQL/Next.js/Prisma) and Atomic CRM (MIT, React/shadcn/Supabase). Their README/architecture/license claims still require pinned source review before any adoption.
- Superpowers and Trail of Bits skills are research candidates. The ChatGPT Superpowers app was suggested earlier but is not confirmed installed; no skills.sh command can be run in this connector-only environment. Compatible practices will be applied manually and recorded honestly.
- No donor code has been approved or integrated by this plan. No production action is authorized.

**Next action:** execute D1 and D2 source reviews, then S1/S2, then choose one pilot. Do not substitute another broad CI-only investigation for these steps.

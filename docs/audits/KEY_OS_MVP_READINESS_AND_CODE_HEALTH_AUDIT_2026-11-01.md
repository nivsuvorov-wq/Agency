# KEY OS — MVP readiness, repository health and refactoring audit

> **HISTORICAL SNAPSHOT — 2026-11-01.** This audit is not the current release status, backlog or authorization. Use the current Release Control and implementation catalog for present state.

**Audit date:** 2026-11-01  
**Repository:** `nivsuvorov-wq/Agency`, branch `main`  
**Release state:** `INTERNAL_ONLY`  
**Audit type:** repository/document/manifest/CI review; not a penetration test, runtime deployment inspection, legal opinion or real-user acceptance.

## 1. Executive conclusion

KEY OS has a substantial and unusually well-tested technical foundation, but it is **not yet an integrated CRM MVP**. The strongest completed work is backend groundwork, relational constraints, PostgreSQL acceptance harnesses, scoped repository queries, transactional audit patterns and repeatable GitHub Actions.

The main gap is now integration and policy closure, not a need for more infrastructure or AI features:

1. Event Core is owner-decided as the only CRM backend, but CRM routes are not mounted in the active server.
2. Native employee accounts are selected, but the trusted-principal contract, login/credential lifecycle and protected HTTP integration are not complete.
3. The manager assignment/task-handoff and collision-safe contact-intake work is still in isolated draft spikes, not canonical source.
4. The current UI/storage is not connected end-to-end to the canonical CRM API; the Event Core client manifest still describes localStorage persistence.
5. Buyer lifecycle, task transitions, exchange access and several action permissions are not fully finalized.
6. Operational release work (privacy/retention, backup/restore, monitoring, deployment and browser/device acceptance) remains open.

**Overall estimate for a narrowly scoped internal CRM MVP: approximately 40% complete (reasonable uncertainty band 35–45%).** This is a weighted delivery-readiness estimate, not a LOC/test-count metric. The backend/CI foundation is materially further along (approximately 70–80% of its foundation scope); the integrated user-facing product is much less complete (approximately 25–35%). Production readiness is lower still (approximately 20–25%).

The repository's `INTERNAL_ONLY` label is correct. A green CI pipeline does not change that status.

## 2. What was inspected

- Root README, CHANGELOG and repository status.
- Candidate branch manifest, Event Core manifest and Local Admin manifest.
- Candidate README and implementation status.
- Architecture decision register, authorization decision register and resource-scope status.
- Buyer CRM implementation gap report, lifecycle contract and operating-process draft.
- Dead-code and structural-refactor audit reports.
- PostgreSQL 16 CI acceptance report and runtime-boundary/source-mapping audit.
- Git tree, tracked file sizes, exact duplicate Git blobs, open/merged PRs, open issues and main-branch Actions history.

The audit was performed against GitHub `main` at the time of review. The latest successful executable-source validation was run #41246338819 on commit `4ebd76be5dd6d72760c65b5fcc6118198152093a`. The current main tip is two commits ahead; compare shows only `docs/architecture/REPOSITORY_STATUS.md` changed (4 additions, 2 deletions). Therefore the latest executable-source CI remains applicable to the unchanged source tree, but the two later documentation commits did not themselves trigger the source-path workflow.

## 3. Work completed

### 3.1 Architecture and scope

Owner decisions already recorded:

- **D-01:** Event Core is the sole CRM backend/API/persistence owner; Local Admin is client/interface only and must not write CRM data independently.
- **D-02:** one agency and one legal entity; no SaaS/multi-tenant or multi-organization model in the canonical scope.
- **D-03:** native KEY OS employee accounts, individual login/password and Event Core-owned opaque server-side sessions; no external SSO dependency in the initial model.
- **D-07:** task assignee is independent; task is visible to its assignee OR current lead owner; manager chooses the recipient of each open task individually during lead reassignment.
- **D-08:** shared contact identity is allowed; phone/email collisions are warnings/manual review; merge is manual only, never automatic.

Technical work already present in `main` includes:

- Event Core lead ingress and PostgreSQL repository path.
- Relational constraints, migration preflight and identifier integrity checks.
- SQL-scoped lead/task/contact read primitives and pagination.
- Agent assigned-lead reads and manager-wide lead reads.
- Transactional interaction + follow-up task + audit writes and idempotent replay acceptance.
- Append-only audit trigger baseline (with privileged DB-owner limitations documented).
- Voice transcription endpoint and review-first client path, including request and provider response bounds.
- Pinned GitHub Actions source-integrity, build/unit and disposable PostgreSQL 16 acceptance across Node 22, 24 and 26.
- Removal of forced test-process exit; test suites now close naturally.

The latest main Actions run #41246338819 completed **12/12 jobs successfully** across the three Node lines, including Event Core and Local Admin PostgreSQL 16 acceptance. This proves only the test paths executed by that workflow; it is not a production security or operational certification.

### 3.2 Work still isolated or draft-only

Open draft PRs at audit time:

- **#51** — transactional lead assignment/reassignment and per-task handoff proof.
- **#52** — collision-safe contact intake/review-case proof.
- **#54** — read-only legacy contact identity collision preflight; based on the #52 spike branch.
- **#55** — combined integration proof for #51/#52, canonical schema concurrency/rollback acceptance and ownership-lock proposal. It explicitly reproduces the remaining contact split-writer gap; the proposed CRM repository is under `spikes/`, not the canonical server runtime.
- **#43** — architecture/authorization/first-slice documentation reconciliation.
- **#26** — agency operating model and diagnostic/market research material; remains unapproved strategy work.

These PRs are useful evidence and prototypes, but **must not be counted as delivered product features** until their required logic is deliberately integrated into canonical Event Core source, reviewed, tested and merged. In particular, a green spike workflow does not mean a production route exists.

### 3.3 Repository activity and size

Observed GitHub inventory:

- 280 tracked files; approximately 15.5 MB of uncompressed tracked file content.
- 108 Markdown files (~0.99 MB).
- 51 `.mjs`, 11 `.js`, 11 `.cjs` files.
- 15 SQL files.
- 7 JSX artifacts (~3.57 MB).
- 11 ZIP archives (~9.80 MB), accounting for about 63% of tracked file bytes.
- 28 merged PRs were returned in the inspected GitHub PR listing; 6 PRs were open and draft.
- 64 commits were returned by the repository commit-history query, spanning 2026-10-27 through 2026-10-31.

These counts demonstrate considerable engineering and audit activity, but do not translate directly into feature completion or person-hours.

## 4. What remains before a useful MVP

The following is the recommended **minimum single-agency internal CRM MVP**, not a promise that every future KEY OS feature is included.

### P0 — must complete for a safe internal pilot

1. **Freeze the MVP contract.** Resolve the minimum D-04/D-05 permissions, login identifier and credential lifecycle, task status transitions (#47), task-recipient eligibility (#48), buyer lifecycle (#49), inactive exchange preview/claim (#50), and legacy `responsible_id` consumer inventory (#45). Keep non-MVP actions explicitly disabled.
2. **Implement native employee authentication.** Credential enrollment/reset/bootstrap, secure password hashing, session issuance/rotation/revocation/expiry, authoritative user lookup, session invalidation and login abuse controls.
3. **Complete the trusted principal and protected HTTP boundary.** Derive identity only from the server-side session; wire CSRF/Origin validation; reject spoofed identity headers; enforce action permission and SQL resource scope on every read/write.
4. **Canonicalize contact identity safely.** Finish the legacy ingress/read/writer inventory, version the phone/email normalization contract, run collision preflight, perform additive/idempotent backfill, shadow-verify, then cut over all writers together. No automatic merge and no unsafe rollback to old uniqueness after shared identifiers are accepted.
5. **Integrate assignment and task handoff into Event Core.** Include assignment history, manager-authorized assignment/reassignment, per-open-task recipient decision, idempotency, stable lock ordering, owner revalidation and atomic audit. Preserve the owner-approved no-silent-bulk-transfer rule.
6. **Close the interaction ownership gap.** The current canonical interaction command must verify current lead ownership/permission under a transactionally safe lead lock before writing an interaction or follow-up task; test both serial orders against reassignment.
7. **Mount only the minimum protected CRM routes** after 1–6 pass. Keep admin/operations/export/contact-search/status mutation denied unless specifically included and approved.
8. **Connect one UI to the canonical API.** The client must stop treating localStorage/local JSON as the source of truth for CRM data. Deliver only the minimum manager queue, assignment screen, agent assigned-lead list/detail, activity/task entry and status display.
9. **End-to-end acceptance.** Synthetic PostgreSQL 16 data, browser tests for manager and at least two agents, direct-ID/list/search/cursor negative authorization tests, retries, concurrency, rollback, session revocation, and no PII leakage.
10. **Pilot operations.** Staging configuration, secrets handling, TLS/proxy boundary, shared rate limiting, structured logs without PII, alerting, backup/restore rehearsal, retention/deletion policy, incident runbook and a rollback plan.

### P1 — can follow after the first usable MVP

- Voice transcription in production (consent, disclosure, provider/legal review, CSRF/session integration, shared quotas, retention/access policy and device QA).
- Property/developer catalog and verified inventory integrations.
- Advanced buyer analytics, dashboards, funnel attribution and forecasting.
- AI recommendations, automated call interpretation beyond review-first assistance, agent scoring and workflow automation.
- Marketing integrations, exports, bulk operations and multi-team hierarchy.
- Broad UI decomposition and design-system polish not required for the first tested workflows.

Do not add more AI, analytics or integrations before the core CRM lifecycle is coherent and measurable.

## 5. Code health: have we created too much?

### 5.1 Findings

**The repository is not large by software-product standards.** 15.5 MB of tracked files is not itself a code-bloat signal. The 11 ZIPs and historical JSX releases are intentional provenance/rollback assets, not active runtime code. The 108 Markdown files are more concerning as a navigation and consistency burden than as storage overhead.

At the time of this audit there were two exact duplicate Git blob paths:

- `archive/reference-materials/BUG_DIAGNOSTICS.zip`
- `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip`

They are byte-identical under Git blob identity. One copy may be redundant, but check `archive/README.md` references and intended provenance before removing either. The duplicate lockfile at `archive/ci-bootstrap/...` and the candidate's active lockfile appears intentional historical bootstrap provenance and should remain.

The Event Core source still has a large UI core file (~484 KB) and generated versioned JSX releases (~504–525 KB). The V46.0 structural audit previously identified a roughly 2,001-line `KlyuchCRMPrototype` component as the main maintainability risk. That audit is dated 2026-10-17 and should be re-run against the exact current source before deciding what to extract. A previous V45.7 dead-code audit removed 50 unreachable helpers, 38 unused constants/local calculations, 37 unused destructured fields/props and 23 unused icon imports; it is historical evidence, not a fresh current-main dead-code scan.

The current server is small and separated into modules. However, the CRM repository/HTTP/authz modules exist beside an active server entrypoint that wires ingress and voice but intentionally does **not** mount the CRM handler. This is deliberate safety gating, not dead code. Do not delete those modules just because they are not yet imported by the active server.

Local Admin's active JSON server, draft PostgreSQL repository and auth schema are not the canonical backend. D-01 says Event Core owns CRM writes and Local Admin is client-only. Keeping the disconnected Local Admin server/adapter as if it were another viable backend creates conceptual and future maintenance risk. Preserve the UI and useful reference patterns, but before MVP integration, explicitly retire or isolate its independent CRM-write server and draft DB path so no one can accidentally deploy a second source of truth.

### 5.2 Refactor recommendation

**Do not perform a broad rewrite now.** The highest-risk issue is incomplete integration/policy, not a demonstrated need to rewrite the 484 KB UI bundle. Large refactors before the first vertical slice would increase regression risk and delay validation.

Recommended limited cleanup:

1. Re-run static dead-code, dependency, duplicate-function and complexity analysis on current main.
2. Identify active versus historical/deferred JSX assembly from the current manifest; do not delete `deferred/` or historical releases without a dependency/provenance proof.
3. Extract only pure, high-churn helpers from the large React component, one bounded domain at a time, with behavior-preserving tests.
4. Keep generated release JSX as build artifacts; do not manually edit generated bundles.
5. Make Event Core the only backend path; isolate Local Admin's local JSON/PG backend from the canonical client role.
6. Consolidate documentation into a small set of living documents: repository status, decision register, first-slice gate register, canonical API/domain contract, buyer process/lifecycle contract and runbooks. Keep historical audit reports, but label them historical and link them from the living index.
7. Remove the exact duplicate archive only after verifying the archive index and provenance.
8. Remove stale evidence logs only after checking whether any current report/manifest links to them.

### 5.3 Manifest and documentation drift

Several repository documents do not fully reflect the current main baseline:

- `BRANCH_MANIFEST.json` still records the 2026-10-26 verification snapshot (Event Core 69 tests; Local Admin 58 passed/2 skipped; PostgreSQL live acceptance NOT RUN). Later main GitHub Actions runs now pass disposable PostgreSQL 16 acceptance and the Node 22/24/26 matrix. The manifest must be marked as a historical snapshot or refreshed; it must not be presented as current.
- Candidate `README.md` still says PostgreSQL acceptance remains pending, which is stale against later CI evidence.
- Local Admin and Event Core server package manifests still declare Node `>=20`, while the canonical workflow validates Node 22.23.4, 24 and 26. Align or explicitly explain the compatibility policy.
- `REPOSITORY_STATUS.md` has a current top-level date and latest CI summary, but some source/archive baseline details in its earlier sections still refer to older commits and archive hashes. Add an explicit "historical snapshot" label or refresh those values.
- Root `CHANGELOG.md` contains only an Unreleased placeholder and does not summarize the meaningful merged changes.
- Older V46.8 authorization documents still describe some decisions as open that the newer 2026-10-31 architecture register records as owner-decided (notably native auth model and shared-contact/task rules). Make the newer register authoritative and mark old registers superseded.

These inconsistencies are a real maintainability problem because they can cause an engineer to implement a decision twice or rely on stale acceptance evidence. Documentation consolidation has higher value than adding more standalone reports.

## 6. Readiness score and basis

This score measures readiness for the **minimum internal CRM MVP** defined in section 4. It does not measure the entire future KEY OS vision.

| Capability group | Estimated completion | Evidence / remaining gap |
|---|---:|---|
| Architecture ownership and scope | 85% | D-01/D-02/D-03 and key task/contact invariants decided; D-04/D-05 and lifecycle details remain |
| PostgreSQL/data-integrity foundation | 75% | migrations, relational constraints and disposable PG acceptance; canonical contact cutover still open |
| Core lead intake and scoped reads | 70% | ingress, agent lead reads, manager lead reads; assignment/triage and complete workflow absent |
| Activity/task/audit commands | 60% | atomic interaction/task/audit and idempotency baseline; ownership guard and lifecycle transitions need canonical integration |
| Authentication and authorization | 25% | opaque-session proof and fail-closed primitives; no full employee login/session lifecycle or mounted protected routes |
| Contact identity and assignment | 20% | strong isolated proofs/preflight; canonical cutover and command integration not complete |
| UI/API end-to-end integration | 20% | client candidate and Local Admin UI exist; canonical API is not the connected source of truth |
| Operations/privacy/release | 15% | CI strong; no deployment, retention policy, backup/restore rehearsal, monitoring or real browser/device acceptance |

**Weighted overall MVP estimate: ~40% (35–45% band).** The most complete assets are engineering infrastructure and isolated backend proofs. The least complete, most critical product path is a real employee logging in and safely completing the buyer workflow through one connected UI and one canonical backend.

A separate production-readiness score would be lower, approximately 20–25%, because the MVP still needs operational controls and a controlled pilot.

## 7. Time estimate to MVP

Planning estimate only; not a commitment or a measured velocity forecast.

**Assumptions:** one experienced full-time full-stack/backend engineer, access to the repository/CI, one owner available to resolve business-policy questions within 1–2 working days, and no major external host/deployment integration surprise.

| Workstream | Estimate |
|---|---:|
| Freeze minimum D-04/D-05, lifecycle, task and exchange policies | 2–4 working days |
| Native login, credential lifecycle, sessions, trusted principal, CSRF/Origin and abuse controls | 5–8 days |
| Canonical contact identity, collision preflight/backfill/shadow verification and safe writer cutover | 4–7 days |
| Canonical assignment/handoff, interaction ownership lock, history and transactional audit | 5–8 days |
| Mount protected minimum routes and connect the UI to Event Core API | 5–8 days |
| Browser/E2E/security regression, backup/restore, staging and pilot runbook | 5–8 days |
| **Total** | **26–43 engineer-days** |

That is approximately **6–9 calendar weeks for one full-time engineer**, assuming decisions and test infrastructure are available without long waits. With two experienced engineers and timely owner decisions, a realistic planning range is **4–6 calendar weeks**, not half the time because integration, schema cutover and acceptance have dependencies. Add **2–4 weeks** after the first MVP for pilot findings and production hardening. A real external deployment, legal/privacy review or substantial UI redesign can extend this.

The business-agency launch path is a separate dependency: `AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md` is explicitly unfilled/unapproved. Legal entity, actual team, segment, offer, income model, clients/deals, budget and operating readiness are not confirmed by the repository. This software estimate does not include validating or launching the real estate agency business.

## 8. Recommended sequence

1. **Stop adding parallel prototypes and new feature branches** unless they close a named MVP gate. Finish the current #51/#52/#54/#55 proof review and promote only the minimum verified code into canonical Event Core.
2. Reconcile D-04/D-05 and issues #45–#50 into one authoritative, concise first-slice contract. Keep unapproved policies explicitly blocked.
3. Resolve contact identity split-writer behavior and legacy field compatibility before any canonical contact migration.
4. Implement native auth + trusted principal + CSRF/Origin and prove negative access tests.
5. Integrate assignment, per-task handoff and interaction ownership guard into Event Core.
6. Mount the minimum CRM routes behind the tested boundary.
7. Connect the minimum UI and execute the complete synthetic-data vertical slice.
8. Run pilot acceptance and operational rehearsal; only then consider changing `INTERNAL_ONLY`.

## 9. Audit limitations

- This was a GitHub repository/manifest/document/CI metadata review. It did not execute the current source locally, inspect a live deployment, run a penetration test, inspect production infrastructure or use real client data.
- Dead-code findings are based on prior audit reports plus current tree inspection. A fresh full AST/dependency scan is still needed before deleting source modules.
- Percentages and time estimates are reasoned planning estimates; the repository does not contain enough validated product acceptance or staffing/velocity data to calculate exact completion or elapsed person-hours.
- The business-agency diagnostic is blank, so business launch readiness cannot be scored from the repository.

**Final recommendation:** stop expanding the architecture surface. The foundation is good enough to build the first narrow, secure CRM vertical slice. Focus the next development cycle on authentication, contact identity, assignment/handoff, ownership-safe interaction, one connected UI and pilot acceptance. Refactor only where the current source scan proves a measurable maintenance or defect risk.


## 10. Post-audit correction — D-03 owner decision reconciliation (2026-11-01)

This section supersedes any ambiguity in this audit or older V46.8/PR #43/Issue #46 wording about whether the initial identity model/provider is selected.

- D-03 is **OWNER-DECIDED**: native KEY OS employee accounts, individual employee login/password, Event Core as the sole credential-verification authority and opaque server-side session owner. An external SSO/managed identity provider is not a dependency for the initial model.
- Still open under D-03: login identifier (email vs assigned username), invitation/bootstrap and enrollment/reset flow, password policy/hash parameters, MFA/recovery, idle/absolute session lifetime, rotation/revoke-all behavior, login abuse thresholds, and email/recovery delivery dependencies.
- D-04 remains open: finalize and test the trusted-principal contract and protected HTTP boundary.
- D-05 remains partial: manager agency-wide lead list/detail and agent assigned-lead read are decided; other action permissions remain separately gated.
- The owner-approved manager agency-wide lead-read scope is not an unresolved team-scope question. It does not grant general manager task access, shared-contact PII access, inactive-exchange preview/claim, or additional mutations.

This correction changes the policy inventory and sequencing language only. It is not evidence that employee login/session issuance, HTTP authorization/CSRF/Origin enforcement, or protected CRM routes are implemented. The release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED. Issue #46 and draft PRs #43/#55 have been annotated so stale statements are not treated as current approval state.


> **Cleanup update (2026-12-14):** the two paths listed below were confirmed byte-identical. The archive index was inspected; the retained `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip` contains a 289-entry `skills-main/` skills bundle, not a standalone bug-diagnostics archive. The misleading duplicate path `archive/reference-materials/BUG_DIAGNOSTICS.zip` was removed in cleanup branch `chore/repository-cleanup-governance-2026-12-14`; the original blob remains in Git history. See `archive/README.md` for the canonical path.
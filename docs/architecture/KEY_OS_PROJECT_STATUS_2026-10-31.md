# KEY OS — project and release status

**As of:** 2026-10-31  
**Overall status:** INTERNAL_ONLY / no production authorization  
**Repository:** `nivsuvorov-wq/Agency`  
**Main commit at review:** `119aef23e5c7f3c54a496479e48e85b3f0a9424c`

## 1. Current main state

PR #5 was merged into the PR #4 branch on 2026-10-30; PR #4 was then merged into main on 2026-10-30. Merge commits:
- PR #5: `919a037c424d879adaf0a07e707fdbbd0ad494c5`
- PR #4: `61bf5757b53bf3f67fba32986515f386806b1dbb`

Main now contains:
- the normalized candidate source tree from PR #5;
- the root source-tree CI workflow;
- three exact npm lockfiles and their checksum manifest;
- the normalized internal ZIP from PR #5.

The original source ZIP remains preserved in `archive/audit-packages/`; bootstrap CI workflow and patch artifacts are preserved under `archive/ci-bootstrap/`.

**Important:** the current main release ZIP is the PR #5 baseline. It does not yet include the PR #8 voice proxy bind guard or the architecture/security documents described below.

## 2. Current main release baseline

- Source tree: 194 files before the PR #8 security additions.
- Original normalized ZIP: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip`.
- PR #5 baseline ZIP SHA-256: `e154e07f380c851adedbfecfb7641c040dddde2d5827853a0ee87973e7f6a7f5`.
- Three npm lockfiles are committed with a separate checksum manifest.
- Direct dependencies are pinned: TypeScript 5.6.3 and pg 8.16.3.

## 3. Verified CI evidence on merged main history

| Run | PR | Result | Scope |
|---|---|---|---|
| [PR #4 run #44](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145671318) | #4 | PASS | Static/unit/build, Local Admin PostgreSQL 16, Event Core PostgreSQL 16, dependency lockfile preparation |
| [PR #5 run #12](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145564970) | #5 | PASS | ZIP/source parity, lockfile checksums, unit/build, both PostgreSQL 16 suites |

These runs validate the named candidate and test paths only. They do not prove an active shared runtime, production authentication, full tenant isolation, production backup/restore or operational readiness.

## 4. Main-based follow-up branch

The earlier PR #8 branch was stacked on the pre-merge PR #5 branch. After PR #4/#5 were merged, that branch diverged from main (60 commits ahead / 4 behind from the common ancestor). To avoid reintroducing already-merged changes, a clean follow-up branch was created from main:

- Branch: `architecture/canonical-source-mapping-main-2026-10-31`
- Intended PR: main-based architecture/security follow-up (PR #9 after CI acceptance).
- It carries only the unique follow-up changes: voice proxy bind guard, architecture mapping, identity/tenant draft, decision register, source-tree CI hardening and release refresh.
- The release ZIP is regenerated from the main-based candidate tree by a gated workflow; no production actions are included.

The older PR #8 is retained temporarily as a superseded draft until the clean main-based PR passes CI. No code from PR #8 has been merged to main.

## 5. Implemented in the main-based follow-up branch (not yet in main)

- Canonical source mapping and P0/P1/P2 security gap audit.
- Draft identity/tenant boundary contract and 13-item architecture decision register.
- Project status and provenance documents.
- Voice proxy trust startup guard: when `VOICE_TRUST_PROXY_AUTH=true`, HOST must be `127.0.0.1`, `::1` or `localhost`; tests cover allowed and rejected bind values.
- Source-tree CI uses pinned action commit SHAs, Node 22.23.4, immutable PostgreSQL 16 image digest, and `cancel-in-progress: false`.
- Refresh workflow tests committed source, runs both PostgreSQL 16 acceptance suites and rebuilds a deterministic ZIP using sorted file paths and fixed timestamps.

## 6. Architecture facts and blockers

### Confirmed facts
- Event Core browser application remains a localStorage-oriented prototype.
- Event Core CRM PostgreSQL schema lacks organizations/memberships and tenant scope.
- Event Core CRM HTTP handler/authz factories are not wired into its active server.
- Local Admin active server uses Local JSON and has no authentication middleware.
- Local Admin PostgreSQL repository and organization/auth migrations are a tested draft path, not active runtime persistence/auth.
- Event Core and Local Admin define overlapping but incompatible leads/tasks/audit/identity models.

### Open blockers
1. Canonical backend/domain-write owner.
2. Commercial tenant/workspace model and organization boundary.
3. Identity provider, session lifecycle and trusted principal.
4. Membership-scoped roles and permission matrix.
5. Lead assignment history and task responsibility policy.
6. Contact identity/deduplication and PII conflict handling.
7. One audit/activity/external-event contract, audit immutability and DB role separation.
8. Developer/development/property reference data ownership.
9. Voice proxy residual trust, CSRF/Origin and audio consent/privacy controls.

See:
- `docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md`
- `docs/architecture/KEY_OS_IDENTITY_AND_TENANT_BOUNDARY_DRAFT_v0.1.md`
- `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md`

All decisions remain OPEN until explicitly approved.

## 7. Next sequence

1. Resolve D-01 through D-08 in the architecture decision register; do not infer approval.
2. Freeze canonical domain ownership and identity/tenant contract.
3. Produce field-level source-to-canonical migration mapping and collision report using synthetic data only.
4. Implement one backend vertical slice: trusted session -> active membership -> lead list/detail -> interaction + next task + audit transaction.
5. Prove two-organization isolation, cross-agent IDOR denial, concurrency, idempotency, rollback and audit permissions on disposable PostgreSQL 16.
6. Connect one UI workflow only after API and recovery parity.
7. Complete privacy/security, backup/restore, monitoring, operational pilot and release gates.

## 8. Non-negotiable release boundary

- No production DB or production migration.
- No real client PII.
- No production credentials/secrets.
- No public deployment or external CRM/form connection.
- No production approval inferred from passing CI.

**Status remains INTERNAL_ONLY.**

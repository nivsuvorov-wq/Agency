# KEY OS — project and release status

**As of:** 2026-10-31  
**Overall status:** INTERNAL_ONLY / no production authorization  
**Repository:** `nivsuvorov-wq/Agency`

## 1. Current source and release

- Original candidate ZIP remains unchanged in `main`.
- Normalized candidate source tree is maintained in the feature branch for PR #5 / PR #8.
- Source tree: 196 files, 4,619,999 bytes.
- Internal ZIP: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip`
- ZIP size: 1,270,940 bytes.
- ZIP SHA-256: `bb143bc686bb1726f29c56d681d67708a9fdd0712c82af142b1badb69b759fc9`.
- Three npm lockfiles are committed with a separate checksum manifest.
- Direct dependencies are pinned: TypeScript 5.6.3 and pg 8.16.3.
- ZIP is generated with sorted file paths, fixed timestamps and `zip -D -X`; CI rebuilds it twice and compares bytes.

## 2. Current PR stack

| PR | Purpose | Base | State |
|---|---|---|---|
| [#4](https://github.com/nivsuvorov-wq/Agency/pull/4) | Root CI and PostgreSQL 16 candidate acceptance | main | Draft / open |
| [#5](https://github.com/nivsuvorov-wq/Agency/pull/5) | Import normalized candidate source, dependency pins and lockfiles | PR #4 branch | Draft / open |
| [#8](https://github.com/nivsuvorov-wq/Agency/pull/8) | Canonical mapping, identity/tenant draft, decision register and voice proxy bind hardening | PR #5 branch | Draft / open |

None of these PRs is merged. The main branch has not been changed by this work. Do not merge the stack automatically.

## 3. Verified CI evidence

| Run | Branch / PR | Result | Scope |
|---|---|---|---|
| [PR #4 run #44](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145671318) | CI candidate branch | PASS | Static/unit/build, Local Admin PostgreSQL 16, Event Core PostgreSQL 16, lockfile preparation |
| [PR #5 run #12](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145564970) | Source import branch | PASS | ZIP/source parity, lockfile checksums, unit/build, both PostgreSQL 16 suites |
| [PR #8 refresh run #4](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147127045) | Architecture/security branch | PASS | Committed-source tests, build, both PostgreSQL 16 acceptance suites, normalized ZIP/checksum refresh |
| [PR #8 source CI run #21](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147133107) | Architecture/security branch | PASS | Source/archive parity, deterministic byte reproduction, lockfile verification, unit/build, both PostgreSQL 16 suites |

These runs validate the named candidate and tests only. They do not prove an active shared runtime, production authentication, full tenant isolation, production backup/restore or operational readiness.

## 4. Implemented in current feature stack

- SHA-256 verification of the original source ZIP.
- Acceptance harness fixes moved into maintained source:
  - PostgreSQL loopback host parsing;
  - explicit text/UUID fixture parameter typing;
  - query-capable scoped test pool with guaranteed connection release.
- Direct dependency pins and three npm lockfiles.
- Full candidate source tree and normalized internal ZIP in Git.
- Deterministic archive generation and checksum checks.
- Voice proxy trust startup guard: if `VOICE_TRUST_PROXY_AUTH=true`, HOST must be loopback. Tests cover allowed and rejected bind values.
- Runtime CI actions pinned by full commit SHA, Node 22.23.4 pinned, PostgreSQL 16.15 image pinned by digest in root acceptance workflows.
- CI concurrency uses `cancel-in-progress: false` so a newer commit does not cancel a running acceptance.

## 5. Architecture facts and blockers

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

## 6. Next sequence

1. Resolve D-01 through D-08 in the architecture decision register; do not infer approval.
2. Freeze the canonical domain ownership and identity/tenant contract.
3. Produce the field-level source-to-canonical migration mapping and collision report using synthetic data only.
4. Implement one backend vertical slice: trusted session -> active membership -> lead list/detail -> interaction + next task + audit transaction.
5. Prove two-organization isolation, cross-agent IDOR denial, concurrency, idempotency, rollback and audit permissions on disposable PostgreSQL 16.
6. Connect one UI workflow only after API and recovery parity.
7. Complete privacy/security, backup/restore, monitoring, operational pilot and release gates.

## 7. Non-negotiable release boundary

- No production DB or production migration.
- No real client PII.
- No production credentials/secrets.
- No public deployment or external CRM/form connection.
- No production approval inferred from passing CI.

**Status remains INTERNAL_ONLY.**

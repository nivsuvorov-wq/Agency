# KEY OS — Disaster Recovery Runbook v1

**Status:** `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. No provider topology, recovery infrastructure or operational roster is established.  
**Targets:** RPO ≤ 60 minutes; RTO ≤ 4 hours (owner-approved objectives as of 2026-12-30; not implemented, measured or demonstrated SLOs).

## 1. Scope

Major outage of primary site A under the A/B/C topology. Provider-specific console instructions must be added after selection. This is not yet an executable production runbook.

## 2. Roles

- Incident commander: declares severity, authorizes failover and records timeline.
- Infrastructure operator: checks provider status, fencing, PostgreSQL and runtime.
- Application verifier: runs only the currently accepted first-slice authentication and CRM smoke tests. Finance, deal/contract, showing/feedback, calendar and document/attachment domains are excluded until separately implemented and accepted.
- Communications owner: informs employees and records service status.

Maintain names and contacts in a protected operational register, not this repository.

## 3. Trigger and evidence

Start the major-incident procedure when A is unavailable or cannot safely serve writes and recovery is expected to exceed normal component restart. Do not promote B after one failed health check.

Record incident ID, declaration time (UTC), symptoms, affected components, provider references, last successful WAL archive and B replay timestamp. Record object/file replication watermarks only if those domains are enabled in the selected release.

## 4. Failover checklist

### A — declare and contain
- [ ] Confirm incident using independent monitoring and provider status.
- [ ] Declare incident and start UTC timeline.
- [ ] Notify operational roles.
- [ ] Determine whether A is down, partitioned or compromised.
- [ ] If compromise is suspected, treat credentials/backups as potentially exposed and invoke security incident procedure.

### B — fence primary
- [ ] Stop application writes to A if reachable.
- [ ] Isolate/power off A through independent provider control plane where possible.
- [ ] Verify A cannot accept writes through any route.
- [ ] Record fencing evidence.

**Stop condition:** if A cannot be fenced or split-brain cannot be excluded, do not promote B to writable.

### C — assess recovery point
- [ ] Inspect B replay position.
- [ ] Inspect latest WAL archive in C.
- [ ] Inspect object/file replication only if object/file storage is enabled; otherwise mark it out of scope.
- [ ] Calculate expected data-loss window.
- [ ] Compare PostgreSQL and required audit recovery points with the owner-approved RPO ≤ 60 minutes; include object/file timestamps only for enabled domains.
- [ ] If a required recovery point exceeds the approved RPO, record the breach and obtain the incident commander decision. Report the measured window and evidence; do not claim compliance unless the complete approved recovery scope is restored within the target.

### D — promote and serve
- [ ] Promote B using the PostgreSQL-version-specific procedure.
- [ ] Confirm B is writable and A remains fenced.
- [ ] Start application runtime with verified release/configuration.
- [ ] Confirm secrets, TLS, DNS and private networking.
- [ ] Switch ingress/DNS only after database and application checks pass.
- [ ] Verify external DNS resolution and HTTPS.

### E — business validation
- [ ] Verify password login, first-login temporary-to-permanent password change, session restore after reload, logout/revocation, admin-only employee deactivation and immediate protected-route denial with a stale browser cookie.
- [ ] Verify manager lead creation/assignment, agent assigned-lead access, task and interaction workflows, lead lifecycle transitions, manager workload and Buyer Matching requirements-to-shortlist.
- [ ] Verify manager-only catalogue writes and the ten-agent synthetic workload/lead-scope scenario where the selected release includes them.
- [ ] Verify audit write evidence in PostgreSQL for supported operations; no audit reader/export UI is currently exposed.
- [ ] Finance, deal/contract lifecycle, showing/feedback/calendar, document/attachment storage and external integrations are excluded from first-slice recovery acceptance until separately implemented and accepted.
- [ ] No duplicate writes or cross-user access.
- [ ] Record actual service restoration timestamp.

### F — close and recover
- [ ] Notify employees and state any limitations.
- [ ] Record actual RPO and RTO.
- [ ] Preserve relevant logs and provider references.
- [ ] Keep former A fenced until rebuilt and reseeded.
- [ ] Perform controlled failback only under a separate procedure.
- [ ] Complete post-incident review and corrective actions.

## 5. RTO and RPO evidence

RTO starts at incident declaration, not first alert. It ends only when the currently accepted first-slice authentication and CRM smoke tests pass, required access-control checks succeed, and audit write evidence is verified. Do not include Finance, deal, showing/feedback, calendar or file/object domains unless separately implemented and accepted.

Report separate recovery timestamps for PostgreSQL, object/files and audit state. Effective RPO is the oldest recoverable timestamp among required data domains. Database promotion alone does not prove RPO compliance.

## 6. Proposed test schedule — NOT CONFIGURED

The following are design targets, not existing automated schedules or approved operational commitments:

- Daily (only after the corresponding infrastructure is provisioned and approved): automated PostgreSQL backup/WAL archive, replication lag, storage capacity and alert-delivery checks. These are proposed checks, not currently configured schedules.
- Monthly (only after an independent backup target and isolated recovery environment exist): restore the accepted first-slice PostgreSQL business and audit state; verify schema/data integrity, login/session restoration, CRM read/write, authorization and audit-write evidence. Include files only if a file/object domain is later implemented and separately accepted.
- Quarterly (only after a provider-specific topology, independent recovery domain and executable runbook are approved): synthetic failover/fencing rehearsal for the accepted first-slice authentication and CRM scope, including DNS/ingress only where the selected topology requires it. Finance, deal/contract, showing/feedback, calendar, documents/files and external integrations are excluded until separately implemented and accepted.
- After material infrastructure or security-boundary changes: repeat the affected checks after the corresponding environment and procedure are approved.
- No schedule above is configured or authorized by this draft; do not create resources, backups, alerts, tunnels or recovery jobs to implement it without the required separate owner approval.

## 7. Mandatory evidence per exercise

Record date, scenario, participants, source/target provider and site, start/declaration/promotion/service-restored timestamps, last acknowledged source transaction, restored database/object timestamps, actual RPO/RTO, smoke-test results, deviations and corrective-action owners.

## 8. Failback

Never reintroduce the old primary as writable while standby is primary. Rebuild/reseed old site from current primary, verify replication, schedule controlled cutover, fence active primary, promote target and validate. Keep rollback plan and record final role assignment.



## Historical current-main and operational-readiness reconciliation — 2026-12-24 (superseded by the 2026-12-28 section)

This runbook remains a **draft / non-executable scenario**, not an approved failover procedure. Its A/B/C topology, provider roles, replication assumptions, WAL archive, object/file replication, DNS switching and recovery compute are conceptual. No primary/standby/independent-backup provider or account, recovery compute, DNS/control-plane provider, replication topology or operational owner/on-call roster has been selected or provisioned.

### Current product boundary

The original business-validation checklist is a future target, not a current-main smoke-test inventory:

- Current first-slice Event Core source mounts password login and a bounded CRM handler. This is source composition only; no runtime, HTTP, browser or PostgreSQL acceptance is established.
- Current first-slice route surface does not expose Finance APIs or attachment/document storage routes. Finance Core and attachment/scanner materials must not be listed as currently testable recovery capabilities.
- Current employee-auth policy defers MFA for every first-slice role. The historical checklist line requiring MFA must not be used to re-enable MFA; the owner decision remains controlling.
- **Superseded status (2026-12-28):** password login, first-login password change, browser session restoration/CSRF rehydration, logout/session revocation, and admin-only employee deactivation are mounted and have focused synthetic Chromium/PostgreSQL acceptance. Evidence: PR #309 session-restore/logout acceptance; PR #355/#356 deactivation integration (admin-only route, session/token revocation, audit and immediate protected-route denial with a stale cookie). This does not mean complete employee lifecycle/offboarding is available: public activation/reset delivery and employee-directory UI remain unmounted. Revalidate the accepted auth/deactivation smoke checks during any future recovery exercise; this evidence is not disaster-recovery or production acceptance.
- Audit write-side source exists, but an audit reader/export route is not part of the current first-slice surface.

### Operational gates before this document can be executed

1. Select and approve the hosting, database, independent backup, object/file (if enabled), recovery-compute and DNS/control-plane providers and their account boundaries.
2. Assign accountable service owner, incident commander, infrastructure operator, application verifier and communications owner; define on-call coverage and protected contact/credential registers.
3. Approve severity/declaration authority, incident communications, evidence preservation, security-incident escalation, credential compromise and break-glass access/revocation procedures. The identity/session contract lists break-glass as an open decision; this runbook does not define or authorize it.
4. Provision independent backups and WAL/PITR only after topology and retention decisions; verify encryption, credential separation, integrity monitoring and access logging.
5. Define approved RPO/RTO measurement start/end points and obtain owner approval. The listed RPO ≤60 minutes and RTO ≤4 hours remain proposed targets, not demonstrated or accepted service objectives.
6. Replace provider-generic steps with versioned provider-specific fencing, promotion, restore, DNS and failback instructions. Add explicit abort conditions and two-person approval where required.
7. Build a synthetic-data exercise matrix limited to capabilities actually mounted in the selected release; add Finance, attachments, external providers and other deferred domains only after their separate acceptance.
8. Conduct and record an isolated restore and full failover rehearsal, including actual data-loss window, service-restoration time, integrity checks, access controls, deviations and corrective-action owners.

Until these gates are closed, the checklists in §§3–8 are planning prompts only. Do not execute failover, backup, restore, DNS, provider, credential or production-data operations based on this draft.

**Current disposition:** KEEP AS FUTURE RECOVERY DESIGN / NOT APPROVED / NOT EXERCISED. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No provider, operational role, break-glass permission, RPO/RTO commitment or production procedure is approved by this addendum.

## Current-main capability and recovery-evidence correction — 2026-12-28

This addendum supersedes the stale first-slice capability statements in the 2026-12-24 reconciliation above. It does **not** convert this document into an executable runbook or approve any production recovery operation.

### Current first-slice capabilities with focused evidence

The current application/source-test/workflow baseline is `17eb0f7e33686574dbabd9f74d64afae8904910b` (PR #407 merge), which includes the latest accepted recovery-harness test and CI workflow changes. Subsequent commits through `672016bd6e9fc0e4291f7669e31fd449e9a3fd24` changed documentation only; they do not change application source, tests or workflow. The former `3fc536d787e9af3e1447a3760850f9d57e50469f` snapshot is stale and must not be used as the current source/test baseline. The following capabilities are implemented and have focused synthetic acceptance evidence:

- Employee authentication and session lifecycle: login/session issue, server-side token hashing, idle expiry, CSRF lookup, rotation, logout, revoke-all, active-user checks and audit.
- Employee credential lifecycle: admin-issued temporary password, employee-created permanent password on first login, one-time activation/reset challenge handling, session revocation and admin offboarding/deactivation.
- First-agency CRM: lead intake and assignment, manager reassignment/task handoff, interaction plus follow-up task, task completion, lead lifecycle close/reopen rules, manager workload aggregates and role/record-scope enforcement.
- Contact identity review, merge and compensating unmerge with audit; real-estate catalogue CRUD; Buyer Matching requirements, explainable suggestions and persisted shortlist.
- Synthetic ten-agent manager/agent workload and lead-scope acceptance.

These are focused application acceptance results on disposable PostgreSQL 16 and, where specified, Chromium. They are not a full broad-L3 pass, production security assessment, Railway staging proof or live-pilot approval.

### Explicitly not current recovery capabilities

- Finance, deals, attachments/document storage, scanning, external file/object storage and calendar/showing workflows are not part of the accepted first-slice recovery smoke-test surface.
- MFA remains deferred; do not infer it from the historical checklist.
- Voice transcription and other external AI/provider integrations remain unapproved and are excluded from the staging process environment.
- Audit write events are produced by accepted paths, but there is no approved audit reader/export route in the current first-slice surface.
- The synthetic ten-agent acceptance does not approve a live ten-agent pilot.

### Logical PostgreSQL backup/restore evidence

The guarded logical backup/restore acceptance is now part of the committed-source CI path. PR #407 (`test(recovery): run backup restore acceptance in CI`) merged to `main` at `17eb0f7e33686574dbabd9f74d64afae8904910b` from tested head `f0e63cdd7170da624553d7df251d2bdc60f9728e`. The workflow sets `RUN_BACKUP_RESTORE_ACCEPTANCE=1` only for the Node 22.23.4 Event Core PostgreSQL 16 acceptance leg; Node 24/26 retain their normal acceptance coverage. Exact-head PR run `52340433138` and post-merge push run `52340971629` both executed the guarded round-trip successfully. The recorded result was `schemas=8; tables=63; rows=625; sequences=8; archiveBytes=454028`, followed by `PostgreSQL acceptance: PASS`.

The harness remains fail-closed. It verifies a guarded loopback disposable `keyos_test` database and the named isolated test container, creates a generated separate restore database in that same disposable PostgreSQL 16 instance, creates a custom-format logical archive in memory, restores with owner/ACL restoration disabled, and compares database metadata, schema objects, table contents/digests, sequence state, extensions, encoding and large-object counts. The source assertion is in `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/postgres-backup-restore-assertions.mjs`; it deliberately excludes cluster globals, roles/ACLs, WAL/PITR, external files, provider failover, encryption/key custody and production recovery.

This recurring CI exercise is evidence of logical database dump/restore within one disposable PostgreSQL container only. It is **not** evidence of independent/off-site backup, backup retention, encryption/key custody, WAL archiving, PITR, provider recovery, volume recovery, failover, fencing, DNS cutover or measured service RPO/RTO. Post-merge run `52340971629` completed all 17 jobs; the focused Event Core PostgreSQL 16 and runtime-role checks passed, while six broad Source Tree and Local Admin PostgreSQL jobs remained failed. Comparison against the immediately preceding exact-head run found no new failure identity attributable to PR #407; broad CI remains red and is not waived.

### Operational implementation evidence and limits

- **Rate-limit cleanup:** PR #316 implements bounded PostgreSQL login-bucket cleanup, runs once after listen and hourly thereafter, skips overlapping runs, sanitizes errors, retries on the next interval and stops on shutdown. Four scheduler unit tests and Event Core PostgreSQL acceptance passed on Node 22/24/26. Production thresholds, HMAC secret, monitoring/alert routing and operator ownership are not approved.
- **Trusted edge:** PR #325 implements the fail-closed edge → Local Admin immediate-peer CIDR check and authenticated BFF → Event Core client-address assertion. No production edge CIDRs, hostname, TLS termination, private network, production secrets or provider topology are configured.
- **Staging implementation:** PRs #337/#338 implement Cloudflare Quick Tunnel with exact email allowlist/PIN → Caddy header normalization → Local Admin BFF → loopback Event Core in one container. PR #363 restricts the staging database name to exact `keyos_staging`. PR #366 allows the generated public Quick Tunnel Host while Caddy remains loopback-bound and preserves the trusted-header checks. CI evidence validates these code paths; no staging service, database, tunnel, domain, volume or deployment is running. An empty Railway project shell was created by mistake on 2026-12-29; it has no services or resources.
- **Railway/provider gate (owner decision 2026-12-29):** project spend authorization is **$0**; the earlier “5” was not a budget. A later empty KEY OS Staging project shell exists, but it has no services, database, bucket, volume, variables or deployment. Do not use Railway or another provider for provisioning/runtime, do not create a service/sandbox/database/tunnel, do not consume trial credit, attach payment details or run billable probes. Outbound TCP/UDP 7844 remains unverified and is not actionable under the current no-spend authorization. Never expose a Railway public domain directly.
- **Argon2id:** PR #328 benchmarked reference parameters only on shared GitHub-hosted Ubuntu runners; measured peak RSS was approximately 308–312 MiB at concurrency 10. These are not target-hardware measurements or a memory-sizing guarantee. Runtime parameter values, session lifetimes and rate-limit thresholds remain unapproved for deployment. Rebenchmark only after hosting image, CPU/memory limits and service topology are selected.
- **Recovery infrastructure:** no production or staging primary/standby, independent backup target, WAL/PITR archive, object/file replication, recovery compute, DNS/control plane, monitoring/alert delivery, on-call roster or restore/failover rehearsal exists. The PR #407 logical backup/restore CI exercise described above is within one disposable PostgreSQL container only; no independent/off-site backup or provider recovery exists.

### Remaining gates before any recovery exercise

1. **BLOCKED BY OWNER COST BOUNDARY:** no Railway/provider egress probe or hosted staging is authorized. Revisit only if the owner explicitly changes the $0 spend decision; no implicit approval is granted by this runbook.
2. The source-level Quick Tunnel/Caddy/BFF/Event Core staging pattern remains implemented and CI-checked, but it is not deployed. Do not create a hosted staging environment under the current authorization.
3. Select and provision an independent backup target and recovery compute; define encryption, credential separation, retention, WAL/PITR, integrity monitoring and alert ownership.
4. Assign named incident commander, infrastructure operator, application verifier and communications owner in a protected operational register; define on-call coverage, incident authority, break-glass and credential-compromise procedures.
5. Obtain explicit owner approval for RPO/RTO targets and measurement definitions. RPO ≤60 minutes / RTO ≤4 hours remain proposals.
6. Only after gates 1–5, conduct an isolated synthetic restore rehearsal and then a synthetic failover/fencing rehearsal. Record actual PostgreSQL/audit recovery points, any file/object scope if later enabled, service restoration time, access-control smoke results, deviations and corrective-action owners.

Until these gates close, §§3–8 remain planning prompts. Do not execute failover, backup, restore, DNS, provider, credential or production-data operations based on this draft.


## First-administrator bootstrap and recovery boundary — 2026-12-28

The one-time owner-operated first-administrator bootstrap is a **local initialization procedure**, not a disaster-recovery or failover mechanism.

- It is guarded for an explicitly confirmed disposable local development/test database and loopback PostgreSQL target. It is not a procedure for staging, production, a promoted standby, or an alternate recovery provider.
- Do not run the bootstrap during incident response to recreate or repair an administrator account. Do not relax its environment/database/role guards, create an out-of-band administrator, or promote an employee role as a recovery workaround.
- Recovery of an existing agency must restore its accepted PostgreSQL business and audit state and then verify the restored admin account, authentication, session revocation/rotation, authorization and audit-write behavior using the accepted synthetic recovery matrix. The disposable logical dump/restore CI harness does not prove that these controls can be restored from an independent backup.
- The owner approved creation of the first account as `role=admin`. That approval does **not** approve the separate `system.bootstrap` / `actor_id=NULL` audit representation. The proposed audit actor and its trusted provenance remain unresolved; do not treat bootstrap audit attribution as an accepted recovery invariant or use it to authorize an operational bootstrap.
- The first-admin CLI's local-only safety checks do not establish an executable production recovery procedure. This runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`.

No recovery action, database access, bootstrap execution, credential operation, provider operation or deployment is authorized by this clarification.


## Current-main correction after PR #412 and PR #425 — 2026-12-29

This addendum supersedes the stale 2026-12-28 bootstrap-provenance statement above. It updates source/acceptance facts only; it does not approve provider operations, deployment, backup provisioning or disaster recovery.

### First-administrator bootstrap provenance

- Trusted `system.bootstrap` audit provenance is implemented on main by PR #412, merge commit `4473678d317bfa98493a73265aeb398aa32ce4de`. The dedicated `keyos_bootstrap_owner` login is the trusted PostgreSQL `session_user`; it is separate from runtime and migration roles, has no role memberships or elevated database-creation privileges, and is restricted to the first-admin credential transition. Caller-controlled request IDs or application markers cannot forge this actor type.
- The first-admin command remains a one-time local initialization procedure for an explicitly guarded disposable local database. This implementation does not authorize running bootstrap during incident response, against staging/production, on a promoted standby, or against a shared database. Recovery of an existing agency must restore its existing admin and audit state from a separately validated backup, then verify authentication, session revocation/rotation, authorization and audit-write behavior.

### Audit/history and replay retention

- Owner-approved Stage 4 controls are implemented on main by PR #425, merge commit `b323aee1b2d0891795459e6d55caa437da8920f2`; migration 030 is committed but has not been applied to any live/shared database.
- Immutable audit events retain event metadata and allowlisted identifiers/workflow state only. Property history retains price, currency, external availability, source kind, verification timestamps and version. Runtime has no direct raw audit JSON, property-history or catalogue-command table read; application paths use the minimized audit projection and fixed-purpose replay/prune functions.
- Catalogue response snapshots expire after 24 hours; technical tombstones remain for 90 additional days. Expired retries within that horizon conflict deterministically and do not re-execute the original command. Free-text lead close/reopen reasons are not retained; only a `reasonProvided` marker remains.
- This changes active database payload retention only. It does not purge copies in backups or archives, provision an archive target, or establish backup deletion schedules. Existing backups may retain older payloads until a separately approved backup-retention procedure applies.

### Remaining recovery and operations gates — still open

- **No independent recovery domain:** no production/staging primary or standby, independent backup target/account, WAL/PITR archive, recovery compute, object/file replication, DNS/control plane or provider-specific fencing/promotion procedure has been provisioned or exercised. The accepted logical PostgreSQL dump/restore test remains confined to one disposable PostgreSQL 16 container.
- **No operational roster or alerting:** named service owner, incident commander, infrastructure operator, application verifier, communications owner, on-call coverage, independent monitoring and alert delivery remain unestablished. Do not invent names or infer on-call responsibility from repository access.
- **No approved objectives:** RPO ≤60 minutes and RTO ≤4 hours remain proposed targets, not approved SLOs or demonstrated capabilities.
- **Staging/provider gate:** the synthetic staging and egress/provider prerequisites recorded in the 2026-12-28 operational reconciliation remain unresolved. No service, tunnel, database, bucket, recovery job, billable probe or provider resource is authorized by this addendum.
- **Exercise gate:** no independent restore or provider failover/fencing rehearsal has been performed. Any future exercise must use synthetic data, an approved isolated environment and a named owner/operator/verifier; it must not be inferred from CI acceptance.

**Current disposition remains:** `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. The application/product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No live/shared database, production/staging environment, real user data, credential operation, provider operation or deployment was accessed or changed by this documentation update.


## Current-main correction — trusted bootstrap provenance and Stage 4 data retention — 2026-12-29

This addendum supersedes the historical bootstrap-provenance paragraph immediately above where it says that trusted `system.bootstrap` attribution remains unresolved. It does not convert this runbook into an executable recovery procedure.

- **Trusted bootstrap provenance is implemented:** PR #412 merged at `4473678d317bfa98493a73265aeb398aa32ce4de`. The owner-approved one-time bootstrap path uses the dedicated `keyos_bootstrap_owner` login role as the trusted provenance boundary. The owner-operated bootstrap remains limited to an explicitly confirmed disposable local development/test database. It is not a staging, production, failover or incident-recovery procedure.
- **Stage 4 audit/history/replay policy is implemented in source:** PR #425 merged at `b323aee1b2d0891795459e6d55caa437da8920f2`. Migration 030 minimizes active audit/property-history payloads and bounds catalogue replay retention. The migration has not been applied to any live/shared database.
- **Backup limitation:** Stage 4 active-database pruning does not retroactively redact existing backup/archive copies. No independent backup target, backup-retention/deletion procedure, WAL/PITR archive, encryption/key-custody process, alternate recovery compute or off-site restore rehearsal is established. Treat any backup created before migration 030 is applied as potentially containing the earlier unminimized payloads.
- **Recovery evidence remains limited:** PR #407's logical dump/restore acceptance runs only inside one disposable PostgreSQL 16 container. It does not prove independent backup, provider recovery, fencing, DNS cutover or service RPO/RTO.
- **Runbook status unchanged:** `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. The proposed RPO ≤60 minutes and RTO ≤4 hours remain unapproved. No provider, operational role, on-call roster, break-glass procedure or failover authority is created by these source merges.

No bootstrap, migration, backup, restore, provider, credential, DNS, production/staging or real-data operation is authorized by this addendum.


## Owner cost-boundary reconciliation — 2026-12-29

- Project spend authorization is **$0**. The earlier “5” was not a $5/month budget. No paid resource, subscription, card attachment, trial conversion, billable probe, hosted deployment or provider-backed staging is authorized.
- The empty KEY OS Staging Railway project shell was created by mistake on 2026-12-29. It contains no service, database, bucket, volume, variables or deployment. Leave it inert; do not perform further Railway actions.
- Historical statements above describing “zero Railway projects” or a possible cost-capped staging approval are superseded by this addendum. The source-level staging implementation and disposable CI tests remain valid code evidence only; they do not establish a deployed staging environment.
- Continue only no-cost source-level review and existing local/disposable synthetic CI checks. The recovery runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`; independent recovery, operational roster/alerting, approved RPO/RTO and rehearsal remain open. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

## Current-main correction after PR #471 and PR #473 — 2026-12-30

This addendum supersedes earlier employee-auth and directory capability snapshots above. It updates the synthetic smoke-test inventory only; it does not approve or exercise disaster recovery, staging, deployment, provider operations or live data access.

### Current accepted first-slice auth/admin smoke-test surface

- Password login, server-side session issue/restore, first-login temporary-to-permanent password change, logout/session revocation and protected CRM access remain mounted and have focused synthetic acceptance.
- The admin-only agent directory is now mounted in Local Admin: authenticated admin `GET /api/auth/employees`, five-field projection (`id`, `username`, `displayName`, `active`, `activatedAt`), including inactive agent accounts. It exposes only refresh, existing temporary-password reissue and existing deactivation actions.
- Employee deactivation uses the existing CSRF-protected admin route and transactional offboarding controls. Self-deactivation and last-active-admin protections are implemented and covered by unit plus disposable PostgreSQL concurrency acceptance (PR #471); the directory journey was covered by exact-head Chromium/PostgreSQL acceptance and post-merge focused checks (PR #473). The one-time temporary-password display now clears on server-provided expiry and when the browser tab becomes hidden; expired/malformed credentials and inactive-tab responses are not rendered (PR #474). Clipboard contents are outside the UI's clearing guarantee.
- Public activation/reset delivery remains unmounted. MFA remains deferred for all roles. No reactivation, role changes, employee deletion, manager/admin directory or audit-reader/export UI is included.
- The directory's five-field response and authorization boundary have a bounded L3 review recorded in Release Control. This is not a full security assessment or recovery exercise.

### Recovery acceptance implication

Any future isolated recovery rehearsal for a release containing PR #473 should include the admin directory read boundary, inactive-agent projection, denial for non-admin principals, and the existing temporary-password reissue/deactivation workflows. The rehearsal must use synthetic identities and must not expose temporary credentials in retained test evidence. The first-administrator bootstrap remains a local disposable-database initialization only, not an incident-recovery or break-glass path.

**Operational disposition unchanged:** this runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. No independent/off-site backup, WAL/PITR, recovery compute/failover/fencing, monitoring/alert delivery, named on-call roster, approved RPO/RTO or provider-backed recovery rehearsal exists. Proposed RPO ≤60 minutes and RTO ≤4 hours remain unapproved. Project spend authorization remains $0; the empty Railway shell stays inert. No production/shared database, real data, deployment, paid resource, provider probe or external ingress/egress is authorized.


## Current-main correction after PR #479 — inbound round-robin recovery acceptance scope — 2026-12-30

This addendum updates the future synthetic recovery smoke-test inventory only. It does not approve provider ingress, staging, deployment, external connectivity, real client data or any recovery exercise.

- PR #479 merged at `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f` adds deterministic round-robin assignment for newly accepted signed-provider leads. Migration 034 adds durable allocator state; assignment, cursor advancement, immutable assignment history and minimized automation audit commit atomically with the accepted lead.
- The trigger is limited to the signed-provider acceptance path. Exact provider replay must return the original lead/assignment without consuming a turn; changed-payload replay must conflict; no active eligible agent must leave the lead unassigned; only active `role=agent` accounts may receive turns; manager reassignment must preserve the cursor.
- Future isolated synthetic recovery validation should include these behaviors using the existing disposable PostgreSQL 16 acceptance harness and synthetic provider submissions. Do not send public provider traffic or enable ingress as part of this runbook. Manager UI/browser smoke checks should verify access only for the assigned agent, denial for other agents, and the manager's existing protected reassignment path.
- Post-merge evidence: compatibility audit `52781586350` PASS; source-tree run `52781586324` passed Event Core runtime-role and PostgreSQL 16 acceptance on Node 22.23.4/24/26. Broad unit suites remain baseline-red; see Release Control for the exact pinned-baseline comparison.
- The automatic assignment slice does not create first-contact tasks, notifications, SLAs/escalations, consent/purpose evidence or calendar events. Those remain unapproved and must not be added to a recovery checklist as current capabilities.
- This is focused application evidence, not an independent backup/restore or failover exercise. The runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`; independent/offsite backup, WAL/PITR, recovery compute/fencing, monitoring/alert delivery, named incident/on-call ownership, approved RPO/RTO and staging/live pilot remain unavailable. OPS-01 remains $0.


## Current-main recovery smoke-test inventory after PR #481 — 2026-12-30

This addendum supersedes older capability wording above where it overstates the mounted employee lifecycle or lists repository-only session primitives as accepted recovery flows. It updates the future synthetic smoke-test inventory only; the runbook remains non-executable and no recovery operation is authorized.

### Current first-slice recovery smoke-test inventory

- Authentication and session flows that are mounted: password login, server-side session issue/restore, first-login temporary-to-permanent password change, exact-Origin/session-bound CSRF mutation checks, current-session logout/revocation, admin agent provisioning and temporary-password reissue, admin-only agent directory read, and admin-only employee deactivation with stale-session denial.
- Session rotation is a tested repository primitive only; no HTTP/BFF/UI renewal route invokes it. Administrator `revokeAllSessions` is policy-gated but not configured in the active runtime and has no mounted route. Do not list either as an accepted user-facing recovery smoke test.
- Public activation-token delivery and password-reset delivery/routes remain unmounted. Repository-level token primitives do not make those workflows available. MFA remains deferred for every first-slice role.
- The admin directory read is restricted to agent accounts and the five approved fields: `id`, `username`, `displayName`, `active`, `activatedAt`; inactive agents remain visible. No email, phone, credential, token, session or audit projection is part of the smoke test.
- Lead intake now has one assignment model across signed-provider and manager-created manual leads (PR #481, merge `3b788c3ed077ad9c33ce78b226dee4c3da67751d`; migration 035). A future synthetic recovery exercise should verify the shared durable cursor, active-agent-only eligibility, equal-turn distribution across both intake paths, exact replay without cursor advancement, changed-payload/recipient conflict, no-agent unassigned fallback, explicit manager-selected initial assignee without cursor movement, and protected later manager reassignment without cursor movement.
- Round-robin does not create tasks, notifications, SLAs/escalations, calendar events, consent/purpose evidence or inferred property/lead lifecycle state. These remain outside the recovery smoke-test surface unless separately approved and accepted.

### Current evidence and non-evidence

- PR #481 exact-head run `52791809444` passed Event Core and Local Admin PostgreSQL 16 acceptance on Node 22.23.4/24/26, full runtime-role HTTP acceptance, opaque-session and native Argon2id checks. Focused Chromium acceptance run `52791809284` passed.
- Current-main post-merge run `52792450779` passed Event Core runtime-role least-privilege/full HTTP acceptance, Event Core and Local Admin PostgreSQL 16 matrices on Node 22.23.4/24/26, opaque-session and native Argon2id checks, and structured failure-report validation. Compatibility audit `52792450734` passed.
- Broad source-tree suites remain baseline-red: Event Core 71 and Local Admin 46 persistent failures across Node 22/24/26. Structured comparison with pinned baseline `52527629421` found zero new failure identities in all six suite/runtime pairs. This is not a full-suite green result or disaster-recovery acceptance.
- The only accepted backup/restore evidence remains PR #407's logical dump/restore within one disposable PostgreSQL 16 container. It does not prove independent/offsite backup, retention, encryption/key custody, WAL/PITR, provider recovery, fencing, failover, DNS cutover or measured RPO/RTO.

**Historical operational disposition (superseded by the 2026-12-30 OPS-02 owner decision below):** `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. At the time of this historical addendum OPS-02 objectives were open; the owner has since approved RPO ≤ 60 minutes and RTO ≤ 4 hours. OPS-03 operational appointments remain open; OPS-04 independent backup/recovery design and OPS-05 monitoring/alert delivery remain unselected/unconfigured; OPS-06 staging/live pilot remains blocked. No provider resource, backup, alert route, public ingress, restore/failover exercise, shared/live database, real user data or deployment is authorized by this addendum.


## Owner-approved recovery objectives — 2026-12-30

- The owner approved **RPO ≤ 60 minutes** and **RTO ≤ 4 hours** on 2026-12-30. These values supersede earlier statements in this runbook that described the same values as proposals or unapproved objectives.
- RPO is measured against the oldest recoverable timestamp across the required first-slice data domains. RTO starts at incident declaration and ends only when the currently accepted first-slice authentication/CRM smoke checks, required access-control checks and audit-write verification pass, as defined in §5.
- Approval is not evidence of capability. Current state remains **NOT IMPLEMENTED / NOT VALIDATED / NOT EXECUTABLE**: no independent backup domain, approved schedule, WAL/PITR, retention, encryption/key custody, recovery compute, monitoring/alerting, named operators or timed restore/failover exercise is established.
- OPS-01 remains a $0 spending authorization. This decision does not authorize providers, accounts, resources, storage, deployment, staging, paid probes or real-user data. OPS-03 operational appointments and OPS-04/05 designs/configuration remain prerequisites to any executable recovery operation.
- Until the required controls are approved, provisioned and tested, record recovery targets as objectives only and make no RPO/RTO compliance claim.


## Vendor-neutral recovery design requirements — draft, not an approved topology

This section translates the approved objectives into acceptance requirements. It deliberately does not select a provider, account, region, topology, retention period, encryption service, or billable resource.

### Recovery-point requirements (RPO ≤ 60 minutes)

- The design must provide a recoverable PostgreSQL state whose end-to-end age is no more than 60 minutes at the point recovery is required. Measure from the latest transaction acknowledged by the primary to the latest transaction durably recoverable from the independent recovery domain; do not equate backup-job start time or job success with achieved RPO.
- A periodic base backup alone is insufficient unless its measured recovery point meets the target under the defined failure model. The design must evaluate continuous or sufficiently frequent WAL archiving, archive delivery/verification lag, and point-in-time recovery. Any required object/file domain must have an independently measured recovery watermark; otherwise explicitly exclude it from the approved release data scope.
- Alert thresholds must leave enough margin for detection, retry and repair before the 60-minute objective is breached. Thresholds and delivery paths remain a design decision under OPS-05.
- Evidence must include transaction marker timestamps, archive/backup timestamps, independent-copy confirmation, restore-point selection and the calculated end-to-end recovery-point age.

### Recovery-time requirements (RTO ≤ 4 hours)

- The measured interval starts at incident declaration and ends only when the §5 first-slice application, authorization and audit-write acceptance checks pass against the recovered environment.
- The design must account for detection/decision, fencing, recovery compute availability, database restore or promotion, schema/configuration/secrets readiness, application start, ingress/DNS where applicable, smoke checks and communications. Do not omit human decision or provider control-plane delays from the measured interval.
- Recovery steps must be executable by the assigned OPS-03 roles, with protected credentials and explicit authority for fencing, promotion and failback. A design that depends on an unavailable individual or unapproved account does not satisfy the objective.
- Evidence must include a timed end-to-end exercise, all phase timestamps, failures/retries, actual RPO, actual RTO and proof that the old primary cannot accept writes after promotion.

### Mandatory design decisions before implementation

1. OPS-03: appoint accountable operational roles and define coverage, deputies and promotion/failback authority in a protected register.
2. OPS-04: select an independent backup failure domain and account boundary; define base-backup/WAL strategy, copy verification, retention/immutability, encryption/key custody, recovery compute and restoration of database roles/grants/configuration.
3. OPS-05: define backup/archive freshness, failure, capacity, restore-test and recovery-service signals; alert delivery and escalation must be tested.
4. OPS-01: obtain an explicit cost/resource authorization for the selected design. Current authorization remains $0; therefore no provisioning or paid validation is permitted.
5. Define failure scenarios and acceptance thresholds, then run isolated restore and timed recovery exercises before treating either objective as demonstrated.

### Design exit criteria

- A reviewed design maps every required first-slice data domain to a recovery mechanism and measurable recovery watermark.
- The design demonstrates how the worst-case recoverable data age stays within 60 minutes, including archive/copy lag and detection delay.
- The complete recovery sequence can be performed within four hours, including authorization and application validation.
- Independent storage, key access, operator availability, monitoring and restore evidence are accounted for without relying on the failed primary or its credentials alone.
- All assumptions, exclusions, costs, owners and residual risks are recorded. Until these criteria are evidenced in an approved environment, the runbook remains non-executable and no compliance claim is allowed.

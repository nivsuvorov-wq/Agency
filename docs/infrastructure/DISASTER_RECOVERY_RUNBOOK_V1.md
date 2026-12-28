# KEY OS — Disaster Recovery Runbook v1

**Status:** Draft / NOT EXECUTABLE; tabletop and technical tests required before operational use. No provider, backup topology, recovery compute or failover rehearsal is established.  
**Targets:** RPO ≤ 60 minutes; RTO ≤ 4 hours (proposed, not approved SLOs).

## 1. Scope

Major outage of primary site A under the A/B/C topology. Provider-specific console instructions must be added after selection. This is not yet an executable production runbook.

## 2. Roles

- Incident commander: declares severity, authorizes failover and records timeline.
- Infrastructure operator: checks provider status, fencing, PostgreSQL and runtime.
- Application verifier: runs only the currently mounted first-slice authentication and CRM smoke tests; Finance, deal/document and attachment checks remain excluded until separately implemented and accepted.
- Communications owner: informs employees and records service status.

Maintain names and contacts in a protected operational register, not this repository.

## 3. Trigger and evidence

Start the major-incident procedure when A is unavailable or cannot safely serve writes and recovery is expected to exceed normal component restart. Do not promote B after one failed health check.

Record incident ID, declaration time (UTC), symptoms, affected components, provider references, last successful WAL archive, B replay timestamp and object/file replication watermark only if object/file storage is enabled in the selected release.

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
- [ ] If object/file storage is enabled, inspect its replication watermark; otherwise record it as outside the first-slice recovery scope.
- [ ] Calculate expected data-loss window.
- [ ] Confirm latest recoverable PostgreSQL and audit timestamps are within the proposed RPO; include file/object timestamps only if those domains are enabled.
- [ ] If either exceeds 60 minutes, record RPO breach and obtain incident commander decision.

### D — promote and serve
- [ ] Promote B using the PostgreSQL-version-specific procedure.
- [ ] Confirm B is writable and A remains fenced.
- [ ] Start application runtime with verified release/configuration.
- [ ] Confirm secrets, TLS, DNS and private networking.
- [ ] Switch ingress/DNS only after database and application checks pass.
- [ ] Verify external DNS resolution and HTTPS.

### E — business validation
- [ ] Verify password login, first-login temporary-to-permanent password change, session restore after reload, logout/revocation, admin-only employee deactivation and immediate protected-route denial with a stale browser cookie. MFA is deferred for every first-slice role; do not make MFA a recovery prerequisite or enable it.
- [ ] Verify manager lead creation/assignment, agent assigned-lead access, task and interaction workflows, lead lifecycle transitions, manager workload, Buyer Matching requirements-to-shortlist, and manager-only catalogue writes.
- [ ] For a 10-agent exercise, verify ten separate synthetic agent sessions, manager workload reconciliation, own-lead access, cross-agent 404 denials and agent denial of manager workload. PR #359 proves this only on disposable local Chromium/PostgreSQL, not Railway staging.
- [ ] Verify audit write events through PostgreSQL evidence for supported operations; no audit reader/export UI is currently exposed.
- [ ] Finance, deal/contract lifecycle, showing/feedback/calendar, document/attachment storage and external integrations are not part of the accepted first-slice runtime; exclude them until separately implemented and accepted.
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

RTO starts at incident declaration, not first alert. Proposed first-slice completion evidence is restored authentication/session lifecycle plus lead, assignment, task/interaction, Buyer Matching, catalogue and manager-workload checks, audit write evidence and cross-agent access denials. Finance, deal/contract, showing/feedback, documents/attachments and other deferred domains are excluded until separately mounted and accepted. RPO ≤60 minutes and RTO ≤4 hours remain proposed targets, not approved or demonstrated service objectives.

Report separate recovery timestamps for PostgreSQL and audit state; include object/files only if enabled in the selected release. Effective RPO is the oldest recoverable timestamp among data domains required by that release. Database promotion alone does not prove RPO compliance.

## 6. Test schedule

The cadence below is a target only after independent backups, WAL/PITR, monitoring and operational owners are provisioned. No automated backup, WAL archive, replication, storage alerting or recovery schedule is currently active.

- Daily: automated backup, WAL archive, replication lag, storage capacity and alert delivery checks.
- Monthly: restore PostgreSQL in isolation; restore selected files only if object/file storage is enabled; verify checksums and application relationships.
- Quarterly: full synthetic-data failover rehearsal including fencing, DNS, authentication/session, lead/task/interaction, Buyer Matching, catalogue, audit and cross-agent access checks. Include Finance, documents or files only after those domains are separately implemented and accepted.
- After material infrastructure changes: repeat affected tests.

## 7. Mandatory evidence per exercise

Record date, scenario, participants, source/target provider and site, start/declaration/promotion/service-restored timestamps, last acknowledged source transaction, restored database/object timestamps, actual RPO/RTO, smoke-test results, deviations and corrective-action owners.

## 8. Failback

Never reintroduce the old primary as writable while standby is primary. Rebuild/reseed old site from current primary, verify replication, schedule controlled cutover, fence active primary, promote target and validate. Keep rollback plan and record final role assignment.



## Historical current-main reconciliation — 2026-12-24 (superseded by the 2026-12-28 reconciliation below)

This runbook remains a **draft / non-executable scenario**, not an approved failover procedure. Its A/B/C topology, provider roles, replication assumptions, WAL archive, object/file replication, DNS switching and recovery compute are conceptual. No primary/standby/independent-backup provider or account, recovery compute, DNS/control-plane provider, replication topology or operational owner/on-call roster has been selected or provisioned.

### Current product boundary

The original business-validation checklist is a future target, not a current-main smoke-test inventory:

- Current first-slice Event Core source mounts password login and a bounded CRM handler. This is source composition only; no runtime, HTTP, browser or PostgreSQL acceptance is established.
- Current first-slice route surface does not expose Finance APIs or attachment/document storage routes. Finance Core and attachment/scanner materials must not be listed as currently testable recovery capabilities.
- Current employee-auth policy defers MFA for every first-slice role. The historical checklist line requiring MFA must not be used to re-enable MFA; the owner decision remains controlling.
- Logout, browser session/CSRF restoration and complete employee offboarding are not wired. A recovery exercise must not claim session revocation or restoration acceptance until those paths are implemented and separately verified.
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


## Current-main and operational-readiness reconciliation — 2026-12-28

This section supersedes the 2026-12-24 current-main snapshot above. The runbook remains **DRAFT / NOT EXECUTABLE / NOT EXERCISED**. Product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; no production deployment or real-client data is authorized.

### Current first-slice authentication and CRM boundary

- Event Core/Local Admin now mount password login, first-login temporary-password change, admin-only employee provisioning and temporary-password reissue, logout/session restore, admin-only employee deactivation, and protected CRM handlers. Deactivation revokes active sessions, outstanding activation tokens and pending first-login challenges transactionally; browser acceptance confirms immediate protected-route denial even when the stale cookie remains. Public activation/reset delivery handlers are not mounted.
- MFA remains explicitly deferred for every first-slice role. The historical MFA checklist is not an authorization to enable MFA.
- Accepted CRM scope includes lead creation/assignment and handoff, assigned-lead reads, task/interaction workflows, lead lifecycle, manager workload, catalogue management and Buyer Matching requirements-to-shortlist. Manager-only catalogue writes and Buyer Matching assignment/role scope have focused repository denial evidence.
- PR #359 proves a synthetic ten-agent cohort through disposable Chromium/PostgreSQL: ten authenticated agent sessions, manager workload reconciled to independent PostgreSQL counts, ten pilot cards, own-lead access, nine cross-agent denials per agent and manager-workload denial. This is local acceptance evidence, not staging or live-pilot acceptance.
- Audit writes are covered for supported flows, but no audit reader/export UI is currently exposed. Finance APIs/workspace, showing/feedback/calendar, deal/contract lifecycle and document/attachment storage are not part of the accepted first-slice runtime. Do not include those domains in first-slice recovery acceptance.

### Operational implementation evidence and limits

- **Rate-limit cleanup:** PR #316 owns bounded PostgreSQL login-bucket cleanup, runs once after listen and hourly thereafter, skips overlapping runs, sanitizes errors, retries on the next interval and stops on shutdown. Four scheduler unit tests and Event Core PostgreSQL acceptance passed on Node 22/24/26. This is focused implementation evidence; production thresholds, HMAC secret, monitoring/alert routing and operator ownership are not approved.
- **Trusted edge:** PR #325 implements the fail-closed edge → Local Admin immediate-peer CIDR check and authenticated BFF → Event Core client-address assertion. No production edge CIDRs, hostname, TLS termination, private network, production secrets or provider topology are configured.
- **Staging implementation:** PRs #337/#338 implement Cloudflare Quick Tunnel with exact email allowlist/PIN → Caddy header normalization → Local Admin BFF → loopback Event Core in one container. CI validates Caddy syntax, builds the image, checks the pinned `cloudflared --allowed-mail` flag and exercises header normalization. PR #363 additionally restricts the staging database name to exact `keyos_staging`. This is code and CI evidence only; no Railway service, database, tunnel, domain, volume or deployment exists.
- **Railway account gate:** read-only account inspection on 2026-12-28 shows Trial, $5 credit, $0 usage and zero projects. Outbound TCP/UDP 7844 remains unverified. No supported no-resource egress probe path is available through the connected integration. Do not create a service/sandbox/database/tunnel or consume trial credit to test it without separate explicit cost-capped approval. Never expose a Railway public domain directly.
- **Argon2id:** PR #328 benchmarked the reference parameters only on shared GitHub-hosted Ubuntu runners; measured peak RSS was approximately 308–312 MiB at concurrency 10. These are not target-hardware measurements or a memory-sizing guarantee. Runtime parameter values, session lifetimes and rate-limit thresholds remain unapproved for deployment. Rebenchmark only after hosting image, CPU/memory limits and service topology are selected.
- **Recovery infrastructure:** no production or staging primary/standby, independent backup target, WAL/PITR archive, object/file replication, recovery compute, DNS/control plane, monitoring/alert delivery, on-call roster or restore/failover rehearsal exists. No backup, restore, promotion, failback or DNS-switch operation has been performed.

### Remaining gates before any recovery exercise

1. Resolve the 7844 egress question through a genuinely no-resource method if one becomes available; otherwise obtain separate explicit cost-capped approval before creating any disposable resource. Current staging approval alone does not authorize billable usage.
2. Establish isolated synthetic staging using the approved Quick Tunnel/Caddy/BFF/Event Core pattern, exact email allowlist, exact `keyos_staging` database, staging-only secrets and verified non-billable cost boundary. No production credentials or real data.
3. Select and provision an independent backup target and recovery compute; define encryption, credential separation, retention, WAL/PITR, integrity monitoring and alert ownership.
4. Assign named incident commander, infrastructure operator, application verifier and communications owner in a protected operational register; define on-call coverage, incident authority, break-glass and credential-compromise procedures.
5. Obtain explicit owner approval for RPO/RTO targets and measurement definitions. RPO ≤60 minutes / RTO ≤4 hours are still proposals.
6. Only after gates 1–5, conduct an isolated synthetic restore rehearsal and then a synthetic failover/fencing rehearsal. Record actual PostgreSQL/audit recovery points, any file/object scope if later enabled, service restoration time, access-control smoke results, deviations and corrective-action owners.

Until these gates close, §§3–8 remain planning prompts. Do not execute failover, backup, restore, DNS, provider, credential or production-data operations based on this draft.

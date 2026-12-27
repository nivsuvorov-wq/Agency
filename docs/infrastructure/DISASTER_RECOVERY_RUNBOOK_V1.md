# KEY OS — Disaster Recovery Runbook v1

**Status:** Draft; tabletop and technical tests required before operational use.  
**Targets:** RPO ≤ 60 minutes; RTO ≤ 4 hours.

## 1. Scope

Major outage of primary site A under the A/B/C topology. Provider-specific console instructions must be added after selection. This is not yet an executable production runbook.

## 2. Roles

- Incident commander: declares severity, authorizes failover and records timeline.
- Infrastructure operator: checks provider status, fencing, PostgreSQL and runtime.
- Application verifier: runs CRM/Finance/auth/document smoke tests.
- Communications owner: informs employees and records service status.

Maintain names and contacts in a protected operational register, not this repository.

## 3. Trigger and evidence

Start the major-incident procedure when A is unavailable or cannot safely serve writes and recovery is expected to exceed normal component restart. Do not promote B after one failed health check.

Record incident ID, declaration time (UTC), symptoms, affected components, provider references, last successful WAL archive, B replay timestamp and file replication watermark.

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
- [ ] Inspect object/file replication watermark.
- [ ] Calculate expected data-loss window.
- [ ] Confirm latest recoverable database and file timestamps are each within 60 minutes.
- [ ] If either exceeds 60 minutes, record RPO breach and obtain incident commander decision.

### D — promote and serve
- [ ] Promote B using the PostgreSQL-version-specific procedure.
- [ ] Confirm B is writable and A remains fenced.
- [ ] Start application runtime with verified release/configuration.
- [ ] Confirm secrets, TLS, DNS and private networking.
- [ ] Switch ingress/DNS only after database and application checks pass.
- [ ] Verify external DNS resolution and HTTPS.

### E — business validation
- [ ] Employee authentication works; MFA and role restrictions remain enforced.
- [ ] CRM read and synthetic/test write checks pass.
- [ ] Deal/task operations pass.
- [ ] Finance read and permitted write checks pass.
- [ ] Audit records are present and consistent.
- [ ] File links resolve and integrity checks pass.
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

RTO starts at incident declaration, not first alert. It ends only when login, CRM read/write, deal/task operations, Finance reads/writes within authorization, audit visibility and document access are verified. AI and nonessential integrations are excluded.

Report separate recovery timestamps for PostgreSQL, object/files and audit state. Effective RPO is the oldest recoverable timestamp among required data domains. Database promotion alone does not prove RPO compliance.

## 6. Test schedule

- Daily: automated backup, WAL archive, replication lag, storage capacity and alert delivery checks.
- Monthly: restore database and selected files in isolation; verify checksums and application relationships.
- Quarterly: full synthetic-data failover rehearsal including fencing, DNS, login, CRM, Finance, audit and files.
- After material infrastructure changes: repeat affected tests.

## 7. Mandatory evidence per exercise

Record date, scenario, participants, source/target provider and site, start/declaration/promotion/service-restored timestamps, last acknowledged source transaction, restored database/object timestamps, actual RPO/RTO, smoke-test results, deviations and corrective-action owners.

## 8. Failback

Never reintroduce the old primary as writable while standby is primary. Rebuild/reseed old site from current primary, verify replication, schedule controlled cutover, fence active primary, promote target and validate. Keep rollback plan and record final role assignment.



## Current-main and operational-readiness reconciliation — 2026-12-24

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


## Current-main first-slice recovery boundary — 2026-12-27

**Current main:** `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`. This addendum updates the 2026-12-24 product-boundary statements above; it does not approve or make this runbook executable.

### Current first-slice smoke-test boundary

- Employee password login, first-login temporary-password change, administrator-only agent provisioning/reissue, session restoration and logout are mounted in Event Core/Local Admin. PR #309 exact head `e548f348a7ceff3b68db2b0d9770b56c9f505cf8`, run `52165894521`, proves Chromium session restore after reload, CSRF rehydration, logout, both cookie clears, protected-route denial, PostgreSQL session revocation and one audit event; Event Core PostgreSQL 16 acceptance passed on Node 22/24/26.
- MFA remains explicitly deferred for every first-slice role. The historical checklist item “MFA and role restrictions remain enforced” must be read as role restrictions only; do not make MFA a recovery prerequisite or add a role exception.
- Employee deactivation/offboarding is not a mounted HTTP/BFF capability. Repository-level deactivation tests do not make application offboarding available. Do not claim offboarding smoke-test acceptance until an owner-approved route/action and acceptance exist.
- The current first-slice route surface does not expose Finance APIs, attachment/document storage routes or an audit reader/export route. Do not list these as testable recovery capabilities for this release. CRM task visibility follows D-07; manager lead-relations reads do not expose task summaries or contact PII.

### Recovery readiness remains blocked

The 2026-12-24 “not approved / not exercised” disposition remains current. No hosting/database/independent-backup/object-store/recovery-compute/DNS provider or account topology, WAL/PITR, file replication, on-call roster, break-glass procedure or accountable incident roles have been selected. RPO ≤60 minutes and RTO ≤4 hours remain proposed targets, not accepted objectives. No isolated backup/restore or failover exercise has been run. The old Local Admin PostgreSQL runbook is historical and is not the current Event Core recovery procedure.

Event Core defaults to loopback but permits an environment `HOST` override; Local Admin is loopback-only and requires a loopback Event Core upstream plus exact HTTPS Origin. Direct-listener reachability, TLS termination, proxy topology and inbound-header stripping remain unverified. These must be resolved for a selected non-production topology before any rehearsal.

**Current disposition:** KEEP AS FUTURE RECOVERY DESIGN / NOT APPROVED / NOT EXERCISED. Do not run backup, restore, failover, DNS, provider, credential or production-data operations based on this draft. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; no 10-agent pilot approval is implied.

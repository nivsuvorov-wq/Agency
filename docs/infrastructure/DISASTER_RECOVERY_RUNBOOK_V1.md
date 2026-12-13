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

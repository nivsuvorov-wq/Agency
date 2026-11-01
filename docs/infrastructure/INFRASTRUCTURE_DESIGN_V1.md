# KEY OS — Infrastructure Design v1

**Status:** Proposed; not approved for production.  
**Date:** 2026-11-01  
**Load:** 5–15 concurrent employees; up to 100 GB files; predominantly business-hours usage.  
**Objectives:** RPO ≤ 1 hour; RTO ≤ 4 hours.

## 1. Purpose

Provider-portable and recoverable hosting baseline. Prioritize independence from one provider/data centre and optional third-party APIs without premature distributed-systems complexity.

This document does not authorize purchases, production deployment, production migrations, or processing real personal data.

## 2. Architecture decisions

1. Event Core remains sole owner of canonical CRM/Finance APIs, persistence, identity/session integration and audit.
2. Local Admin is a client; no independent CRM/Finance write path.
3. PostgreSQL remains the canonical relational database.
4. Use active-passive recovery, not multi-primary active-active writes.
5. A is the only writable primary in normal operation. B is warm standby. C is independent backup storage.
6. Fence A before promoting B. Never allow split-brain.
7. AI, email, messaging and third-party APIs are optional. Core CRM/Finance workflows must work without them.
8. Infrastructure is reproducible from version-controlled configuration. Secrets and secret-bearing state are never committed.
9. No Kubernetes or distributed database in v1 without measured need.
10. Production gates remain closed until application security and operational acceptance pass.

## 3. Logical topology

- **A — primary:** application runtime, PostgreSQL primary, private network and ingress.
- **B — warm standby:** different provider and physical data centre; PostgreSQL standby; prepared application runtime; separate administrative account.
- **C — backup domain:** encrypted base backups, WAL archive, file backups and integrity manifests; separate provider/account and credentials.
- **Independent control plane:** DNS, replication/uptime monitoring, alert delivery and emergency access documentation. Must not depend solely on A.
- **Integration plane:** AI Gateway and third-party adapters, outside critical transaction paths.

A and B must be distinct failure domains. Provider names, jurisdictions and locations remain unselected pending legal, technical and commercial review.

## 4. Initial capacity hypotheses

For synthetic-data pilot only; not guaranteed capacity:

| Component | Initial target |
|---|---|
| A application | 2–4 vCPU, 4–8 GB RAM |
| A PostgreSQL | 4 vCPU, 8–16 GB RAM, 100–200 GB NVMe |
| B standby + application | 4 vCPU, 8–16 GB RAM, 100–200 GB NVMe |
| C backup/object storage | 200–300 GB initial quota; expand after measuring retention and growth |

Prefer separate application and database hosts on A. On B they may share a host if a full recovery rehearsal proves sufficient capacity and timing. Store property media in object storage, not VPS root disks.

## 5. Data and recovery

### PostgreSQL
- PostgreSQL 16 baseline, subject to repository compatibility review.
- Continuous WAL archiving to C; target archive completion interval ≤ 5 minutes.
- Asynchronous streaming replication from A to B.
- Daily base backup initially; retention/frequency finalized from measured database size, change rate and restore tests.
- PITR capability, checksums, encryption in transit and at rest.
- Monitor WAL archive age, standby replay lag, backup age, restore-test status and disk capacity.
- Alert at 10 minutes replica lag; critical at 30 minutes; escalation at 45 minutes. These are operational buffers, not replacements for the 60-minute RPO.
- Alert immediately on replication/archive failure.

### Files
- S3-compatible object-storage abstraction.
- Versioning and integrity checks.
- Independent copy to C or another approved failure domain.
- Track upload completion and replication status in application metadata.
- Restore database and objects to a consistent point; validate referenced objects before declaring recovery complete.

### RPO semantics
RPO ≤ 60 minutes applies to acknowledged durable business changes and uploaded files at the incident point. Report actual latest recoverable timestamp for database and files separately. If either exceeds 60 minutes, RPO failed.

### RTO semantics
RTO ≤ 4 hours runs from incident declaration to verified availability of login, CRM read/write, deal/task operations, Finance read/write within authorization, audit visibility and document access. AI and nonessential integrations are excluded.

## 6. Failover

1. Declare incident and appoint incident commander.
2. Determine whether A is unavailable, partitioned or compromised.
3. Fence A using independent provider controls or equivalent verifiable write isolation.
4. Inspect B replay position and C WAL/object archive; calculate potential loss.
5. Promote B only after fencing and recovery-point assessment.
6. Start application services; validate configuration, secrets, migrations and connectivity.
7. Switch traffic only after B is confirmed writable and A is fenced.
8. Run business smoke tests; record actual RPO/RTO.
9. Do not automatically fail back. Rebuild/reseed former A and perform controlled role reversal.

**Stop condition:** if A cannot be fenced or split-brain cannot be excluded, do not promote B to writable.

## 7. Security and legal boundaries

- PostgreSQL is private-network-only; no public listener.
- HTTPS for user ingress; administrative access through restricted channel and MFA.
- SSH keys only; disable root/password SSH login.
- Secrets in dedicated secret manager or protected host store; never in Git, images, CI logs or browser bundles.
- A/B/C accounts and recovery credentials are independent.
- Backup deletion protection/immutability where supported.
- Logs are redacted and must not become a shadow store of client PII.
- Classify personal, financial, confidential and non-personal data before selecting jurisdictions or cross-border copies.
- This design does not itself establish 152-FZ compliance or authorize cross-border transfer. Obtain current legal review for each data flow and storage location.
- Do not send client identities, phones, addresses, deal documents or financial records to external AI by default.

## 8. Portability

- Containerized services with pinned versions and reproducible builds.
- Standard PostgreSQL and documented migrations.
- S3-compatible storage adapter; no provider-specific object API in domain logic.
- Infrastructure configuration as code; remote state encrypted and access-restricted.
- Document DNS, TLS, firewall, backup, restore, monitoring and secret rotation.
- Maintain a tested provider-exit procedure and periodic restore to an alternate provider.

## 9. Cost envelope

Planning allowance: approximately 5,800–15,000 RUB/month for small A/B/C infrastructure, storage, monitoring and traffic buffer. Not a quote or approved spend. Excludes engineering/operations labour, taxes where applicable, support plans, setup and incident recovery. Obtain current written tariffs and confirm payment/access eligibility.

## 10. Production gates

No production deployment or real client data until:
- trusted employee authentication/session and MFA controls are complete;
- CSRF/Origin and resource-level authorization are enforced;
- Finance and CRM routes pass positive and negative authorization tests;
- production migration/rollback procedures are reviewed;
- secrets, TLS, backups, restore, monitoring and incident access are verified;
- data classification and jurisdiction/legal review are approved;
- synthetic-data failover rehearsal proves RPO ≤ 60 minutes and RTO ≤ 4 hours;
- owner explicitly approves production activation.

## 11. Open decisions

- Select A/B jurisdictions and providers after due diligence.
- Confirm whether RTO applies 24/7 or business hours; until decided, design response as 24/7.
- Confirm whether 100 GB is current total or first-year growth.
- Assign operational owner/on-call coverage.
- Finalize backup retention from measured data volume/change rate.
- Select DNS/control-plane provider independent of A and B.

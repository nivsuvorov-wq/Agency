# KEY OS — Provider Selection Matrix

**Status:** Railway is the owner's preferred platform candidate; technical, legal and commercial acceptance remain open.  
**Date:** 2026-11-01.

## 1. Selection rule

Do not choose from headline price alone. The selected platform must support the actual Event Core runtime, secure identity/session boundaries, tested recovery, data export and legal requirements. A/B failure domains and C backup credentials must remain independent. A Railway region or Railway-managed HA cluster alone does not provide provider-level independence.

## 2. Preferred candidate: Railway

Owner preference: Railway.

Official public documentation reviewed 2026-11-01:

| Area | Published capability | Assessment for KEY OS |
|---|---|---|
| Application hosting | GitHub/container deployments, Dockerfile, health checks, config-as-code | Promising fit; must validate against Event Core entrypoint and startup/migration behavior |
| Regions | EU West in Amsterdam; US West, US East and Singapore also listed | Amsterdam is the closest documented EU region; not a Russian data-residency solution |
| PostgreSQL | Managed template; optional HA cluster with Patroni, etcd and HAProxy; optional PITR and connection pooling | Suitable for synthetic-data proof of concept; enable and test HA/PITR explicitly |
| Object storage | Private S3-compatible buckets; bucket region chosen at creation and cannot be changed | Candidate for property files; still require independent off-platform backup/export |
| Backups | Scheduled/on-demand volume backups; PostgreSQL PITR | Helpful recovery layers, but not a substitute for independent backup domain C |
| Security / residency | Encryption at rest/in transit; services and volumes run in selected region; Railway says its own processing primarily occurs in the US | Must review DPA, subprocessors, logs, support access and all data flows before any personal data |
| Pricing | Pro plan minimum $20/month plus metered resource usage; volumes, compute, memory, egress and buckets billed separately | Not a total-cost estimate; calculate from measured usage and actual storage requirements |
| Availability | Plan page advertises availability targets; Railway database documentation says databases do not currently have a published uptime SLA | Do not treat the plan target as a database SLA or proof of RTO |

Sources (official Railway documentation):
- Regions: https://docs.railway.com/deployments/regions
- PostgreSQL: https://docs.railway.com/databases/postgresql
- PostgreSQL HA: https://docs.railway.com/databases/postgresql-ha
- Database operations / SLA scope: https://docs.railway.com/databases
- Backups: https://docs.railway.com/volumes/backups
- Volumes: https://docs.railway.com/volumes/reference
- Storage Buckets: https://docs.railway.com/storage-buckets
- Security and data residency: https://docs.railway.com/enterprise/security
- Pricing: https://railway.com/pricing

### Railway-specific acceptance conditions

1. Use Railway first for an isolated synthetic-data staging environment; do not upload real client, employee, deal, financial or identity data during the proof of concept.
2. Confirm the exact project/service region, bucket region, database region, log content and support/data-processing flows.
3. Confirm current DPA, subprocessors, contractual data residency, access locations and payment/account availability.
4. Do not assume EU hosting means all processing stays in the EU. Railway documentation states that its own processing primarily occurs in the US; logs and internal platform copies need specific contractual clarification.
5. Railway's PostgreSQL HA is provider-internal automatic failover. It does not replace a standby in a different provider and physical failure domain.
6. Configure PostgreSQL backups/PITR and test restores; additionally export encrypted database backups/WAL and object data to an independent provider/account with separate credentials and deletion protection.
7. Prove an exit path: export PostgreSQL, objects, configuration and secrets metadata; restore to a non-Railway environment.
8. Validate RPO ≤ 60 minutes and RTO ≤ 4 hours through a timed synthetic-data recovery exercise. Platform marketing claims are not test evidence.
9. Confirm capacity and full cost for up to 100 GB files. Do not assume the application service volume is the right place for property media; evaluate Railway Buckets and independent copies.

**Legal gate:** the agency operates in the Russian real-estate context. Before placing personal data of Russian citizens in Railway, obtain qualified review of 152-FZ localization, initial collection/storage requirements, cross-border transfer, DPA and subprocessors. An Amsterdam deployment is not presumed compliant. Railway may still be used for synthetic data or components that contain no regulated/personal data if the architecture and legal review support that separation.

## 3. Other candidates retained as fallback / independent recovery options

These are leads from public pages checked 2026-11-01, not endorsements or verified commitments.

| Candidate | Published example | Location evidence | Potential role |
|---|---|---|---|
| Drechthosting | Cloud VPS 4: 4 vCPU, 8 GB, 100 GB, from €10.45/month excl. VAT | EU; exact DC to confirm | Alternate compute candidate |
| Globestar Solutions | 4 vCPU, 8 GB, 80 GB from €12.59/month | Helsinki, Nuremberg, Falkenstein listed | Alternate compute candidate |
| netcup | VPS 1000: 4 vCore, 8 GB, 128 GB; €14.50 excl. VAT / €16.68 incl. VAT with 12-month term | Exact selected DC to confirm | Alternate compute candidate |
| Cloud4U | Corporate cloud platform; locations listed in Moscow, Novosibirsk, Amsterdam, Frankfurt and Istanbul | Multiple jurisdictions/DCs advertised | Multi-location candidate; clarify independence |
| Selectel | Russian VPS/cloud offering | Russian locations; selected DC to confirm | Russian-resident data candidate |

Sources:
- https://www.drechthosting.nl/en/vps-virtual-private-server/
- https://www.globestar.nl/en/compute/vps
- https://www.netcup.com/en/server/vps
- https://www.cloud4u.ru/en/about/infrastructure/
- https://selectel.ru/services/cloud/servers/vps-russia/

Prices, taxes, availability and terms can change. Confirm final checkout price directly. Two regions at one provider do not protect against provider/account failure.

## 4. Due-diligence questionnaire

### Commercial and account
- Contracting entity, governing law and billing currency.
- Payment methods available to the agency and renewal behavior.
- Suspension/termination policy and grace period.
- Support response commitments and escalation path.
- Export/termination assistance and data deletion confirmation.
- Taxes/VAT and complete monthly/annual cost.

### Infrastructure
- Exact physical data-centre location and operator.
- Whether A/B are separate facilities, power/network domains and providers.
- CPU class, shared vs dedicated vCPU, RAM guarantees, NVMe performance/IOPS.
- IPv4/IPv6 availability and cost.
- Network capacity, traffic quotas, egress pricing and DDoS policy.
- Out-of-band console access if SSH/network fails.
- Snapshot/backup semantics and whether snapshots share the same failure domain.
- API and Terraform/provider automation support.

### PostgreSQL and backup
- Private networking and firewall controls.
- Stable network path between A and B.
- PostgreSQL 16 compatibility and streaming replication/WAL support.
- S3 API compatibility, versioning and object lock/immutability.
- Lifecycle policies, API limits, restore/egress cost and export speed.
- Separate backup credentials from compute administrator credentials.

### Security and compliance
- Data processing agreement and subprocessors.
- Data residency and support-access locations.
- Incident notification commitments.
- Encryption options and key ownership.
- Independent audit/certification evidence, not marketing claims alone.
- Cross-border data flows and legal basis, where applicable.

## 5. Scoring

Score 0–5 with evidence; unknowns remain unknown. Do not score marketing claims as proven.

| Criterion | Weight |
|---|---:|
| Failure-domain independence and resilience | 20% |
| Data location/legal suitability | 20% |
| Recovery access, support and operational control | 15% |
| PostgreSQL/WAL/network suitability | 15% |
| Backup immutability and portability | 15% |
| Price predictability and payment feasibility | 10% |
| IaC/API support | 5% |

Unresolved legal blocker or no viable recovery access disqualifies a candidate regardless of weighted score.

## 6. Required output before purchase / production

- Railway synthetic-data deployment and compatibility report.
- Legal review of data classification and every proposed jurisdiction/data flow.
- Written full-cost estimate for the expected workload and 100 GB file requirement.
- Independent backup provider/account with separate credentials and deletion protection.
- Tested restore and provider-exit/export procedure.
- Timed recovery test proving RPO ≤ 60 minutes and RTO ≤ 4 hours.
- Owner approval before production activation.

No paid resources are activated as part of this evaluation.

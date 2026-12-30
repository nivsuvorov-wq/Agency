# KEY OS — Provider Selection Matrix

**Current status (2026-12-30):** Railway is **NOT AUTHORIZED** for staging or production use. The 2026-12-28 synthetic-staging approval was superseded by the owner's 2026-12-29 `$0` spend boundary and explicit no-Railway instruction. Do not create or modify any Railway project, service, database, bucket, volume, variable, deployment, subscription or billable probe. The empty `KEY OS Staging` project shell must remain inert and must not be deleted. This matrix is retained as historical due-diligence evidence only. Production provider selection remains open.

## 1. Selection rule

Do not choose from headline price alone. The selected platform must support the actual Event Core runtime, secure identity/session boundaries, tested recovery, data export and legal requirements. A/B failure domains and C backup credentials must remain independent. A Railway region or Railway-managed HA cluster alone does not provide provider-level independence.

## 2. Historical staging candidate: Railway — NOT AUTHORIZED

**Historical owner approval — 2026-12-28 (SUPERSEDED):** Railway was conditionally considered for isolated synthetic staging. The owner later set spend authorization to `$0` and explicitly prohibited further Railway use. No staging use is currently authorized.

**Current cost/resource boundary:** `$0`; no free or paid Railway resource, plan, subscription, card attachment, trial conversion, billable usage or provider action is authorized. Do not test account eligibility or create resources.

**Data boundary:** do not place real client, employee, contact, lead, deal, financial, identity or other personal/confidential data in this staging environment. Use staging-only secrets and synthetic fixtures; never use production credentials or production databases.

Official public documentation reviewed 2026-11-01:

| Area | Published capability | Assessment for KEY OS |
|---|---|---|
| Application hosting | GitHub/container deployments, Dockerfile, health checks, config-as-code | Promising fit; must validate against the future Event Core entrypoint and startup/migration behavior |
| Regions | EU West Metal in Amsterdam; US West, US East and Singapore also listed | Amsterdam is the closest documented EU region; not a Russian data-residency solution |
| PostgreSQL | Managed template; optional HA cluster backed by Patroni, etcd and HAProxy; PITR and connection pooling can be enabled | Suitable for synthetic-data proof of concept; HA, PITR and pooling are opt-in and must be tested |
| Object storage | Private S3-compatible buckets; bucket region fixed at creation | Good candidate for staging files, but important S3 features are currently unsupported (see below) |
| Backups | Scheduled/on-demand volume backups; PostgreSQL PITR via continuous WAL archiving to a Railway bucket | Useful recovery layers, but PITR bucket is still within Railway's provider/account domain; require independent off-platform backup/export |
| Security / residency | Services and volumes run in selected region; Railway says its own processing primarily happens in the US | Must review DPA, subprocessors, logs, support access and all data flows before any personal data |
| Pricing | Pro subscription $20/month, including $20 resource usage credit; additional resource usage is billed when it exceeds included credit | Not a fixed total-cost estimate; model CPU, RAM, service egress, storage, bucket use and backups |
| Availability | Pro plan advertises a 99.99% availability target; Railway says it does not currently publish a database uptime SLA | Do not treat plan availability target as a database SLA or proof of RTO |

### Current ingress and no-cost-plan compatibility — reviewed 2026-12-28

**Ingress trust limitation (blocking for the current PR #325 contract):**
- Railway's public HTTP edge overwrites `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host` before forwarding to the service.
- Railway support confirms the service sees a changing proxy socket-peer address and Railway publishes no stable ingress source CIDRs. The observed `100.64.0.0/10` range is explicitly not a supported trust contract.
- Railway does not provide an app-visible signed edge assertion, mTLS edge identity or edge-only ingress marker. Other services in the same project/environment can reach a service over private networking and send their own headers; the environment is the trust boundary.
- The current KEY OS edge contract requires validating the immediate TCP peer against an explicit CIDR allowlist before trusting one canonical forwarding address. Therefore, do not configure Railway ingress using guessed/observed peer ranges or trust `X-Real-IP` alone. Railway's documented header sanitization is not equivalent to the current app's peer-authentication contract.
- Railway Static Outbound IPs are outbound-only and require Pro; they cannot solve inbound edge-peer validation.
- Private networking uses WireGuard tunnels and internal DNS, isolated by project/environment. The published contract does not promise a stable per-service source CIDR suitable for the current allowlist. Event Core's current BFF signature verifier also accepts the signed assertion only from its loopback peer, so separate Railway services need an explicitly reviewed transport/trust change.

**No-cost tier constraints:**
- The current Free plan is $0/month, requires no credit card and includes $5/month of resource-usage credits; workloads stop when the allowance is exhausted. It supports one project with up to three services, up to 1 vCPU / 0.5 GB RAM per service, one 0.5 GB volume and single-node database services.
- Free services sleep after 5–10 minutes without outbound activity and wake on demand. This is suitable only for limited, intermittent synthetic smoke tests, not a continuously available 10-agent pilot.
- Region selection is documented as a Trial capability, not a Free-plan guarantee; do not assume Free staging can be placed in Amsterdam.
- Account eligibility, actual plan state, resource limits and a hard cost stop must be verified before creating any resource. No plan upgrade, paid feature, paid resource or billable overage is approved.

**Historical disposition — superseded:** Railway is not an approved staging candidate and must not be used. The ingress-trust findings remain valid historical due-diligence evidence, but no Railway deployment path is to be pursued. Do not add a Railway deploy manifest or relax current trust checks. The empty `KEY OS Staging` shell remains inert.

Sources (reviewed 2026-12-28):
- Public edge behavior: https://docs.railway.com/networking/edge-networking and https://docs.railway.com/networking/public-networking/specs-and-limits#technical-specifications
- Private networking: https://docs.railway.com/networking/private-networking and https://docs.railway.com/networking/private-networking/how-it-works
- Static outbound IPs: https://docs.railway.com/networking/static-outbound-ips
- Free plan: https://docs.railway.com/pricing/free-plan
- Railway support on ingress peer identity: https://station.railway.com/questions/how-should-an-http-service-verify-railwa-6ba6f7aa and https://station.railway.com/questions/is-100-64-0-0-10-the-documented-source-r-c8648416

### Important Railway Buckets limitations

Railway documents these current characteristics:
- Buckets are private and S3-compatible; access is via credentials or presigned URLs.
- Bucket storage is $0.015 per GB-month; bucket egress is free, but service egress is charged (including service-to-bucket uploads over the public network).
- Bucket region cannot be changed after creation.
- Server-side encryption, object versioning, object lock and bucket lifecycle configuration are **not currently supported**.
- Bucket deletion is recoverable for 52 hours after deployment of the deletion; after that, stored objects are destroyed.
- Buckets are not available on the private network.

For KEY OS this means:
- Do not use a Railway Bucket as the only copy of important documents or backups.
- Do not assume immutability, version retention or lifecycle expiry controls.
- Use a separately controlled backup domain with its own credentials and deletion protection.
- Evaluate whether client files need a storage provider with server-side encryption, versioning and object-lock/WORM controls before any real data is introduced.
- Prefer backend-mediated authorization or short-lived presigned URLs; never expose bucket credentials to the browser.

### Current cost notes

- Pro is $20/month and includes $20 of resource-usage credit; compute/volume usage beyond the included amount is charged.
- Railway publishes RAM at $10/GB-month, CPU at $20/vCPU-month, volume storage at $0.15/GB-month and service egress at $0.05/GB.
- Buckets are $0.015/GB-month with free bucket egress and API operations; service egress for uploads to buckets is still billed.
- 100 GB in a bucket would be approximately $1.50/month for storage alone at the published rate, excluding compute, upload egress, independent copies, taxes, FX and any other services. This is not a total infrastructure quote.
- Pro volume storage defaults to 50 GB and can be increased; it is not the right assumption for the 100 GB property-file requirement.
- Set both soft and hard workspace usage limits before staging deployment; understand that reaching the hard limit takes workloads offline.

Sources (official Railway documentation):
- Regions: https://docs.railway.com/deployments/regions
- PostgreSQL: https://docs.railway.com/databases/postgresql
- PostgreSQL HA: https://docs.railway.com/databases/postgresql-ha
- Database operations / SLA scope: https://docs.railway.com/databases
- PITR: https://docs.railway.com/volumes/point-in-time-recovery
- Volumes: https://docs.railway.com/volumes/reference
- Storage Buckets and unsupported features: https://docs.railway.com/storage-buckets
- Bucket billing: https://docs.railway.com/storage-buckets/billing
- Security and data residency: https://docs.railway.com/enterprise/security
- Pricing: https://railway.com/pricing
- Cost controls: https://docs.railway.com/pricing/cost-control

### Historical Railway-specific due-diligence criteria — NOT AN EXECUTION PLAN

1. No Railway action is authorized. This list is retained only to preserve the historical questions that were considered; do not execute it.
2. Confirm the exact project/service region, bucket region, database region, log content and support/data-processing flows.
3. Confirm current DPA, subprocessors, contractual data residency, access locations and payment/account availability.
4. Do not assume EU hosting means all processing stays in the EU. Railway documentation states that its own processing primarily occurs in the US; logs and internal platform copies need specific contractual clarification.
5. Railway's PostgreSQL HA is provider-internal automatic failover. It does not replace a standby in a different provider and physical failure domain.
6. Configure PostgreSQL backups/PITR and test restores; additionally export encrypted database backups/WAL and object data to an independent provider/account with separate credentials and deletion protection.
7. Prove an exit path: export PostgreSQL, objects, configuration and secrets metadata; restore to a non-Railway environment.
8. Validate RPO ≤ 60 minutes and RTO ≤ 4 hours through a timed synthetic-data recovery exercise. Platform marketing claims are not test evidence.
9. Confirm capacity and full cost for up to 100 GB files. Do not assume the application service volume is the right place for property media; evaluate Railway Buckets and independent copies.
10. Do not rely on Railway Buckets for object lock, version history, lifecycle policies or server-side encryption; these are not currently supported.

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
- S3 API compatibility, versioning, object lock/immutability and server-side encryption.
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

## 7. Current no-go boundary — 2026-12-30

- The former conditional synthetic-staging approval is superseded by the explicit owner `$0` spend boundary and no-Railway instruction.
- Do not use the empty `KEY OS Staging` Railway project, inspect or change its settings, create resources, attach a card, start a trial, configure variables, deploy or delete the shell.
- No-cost source-only review and existing local/disposable CI tests remain allowed. Provider selection, staging, live pilot, backup target, monitoring and recovery infrastructure remain blocked.
- Any future infrastructure change requires a new explicit owner decision that supersedes this no-go. Until then, this matrix is historical research, not a provider work order.

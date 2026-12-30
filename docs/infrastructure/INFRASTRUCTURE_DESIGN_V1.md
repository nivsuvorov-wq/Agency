# KEY OS — Infrastructure Design v1

**Status:** Proposed; Railway is the owner's preferred hosting candidate, not approved for production.  
**Date:** 2026-11-01  
**Load:** 5–15 concurrent employees; up to 100 GB files; predominantly business-hours usage.  
**Owner-approved recovery objectives (2026-12-30):** RPO ≤ 60 minutes; RTO ≤ 4 hours for the accepted first-slice PostgreSQL business/audit state and authentication/CRM recovery boundary. These are approved targets, not measured capabilities or purchase/deployment commitments.

## 1. Purpose

Provider-portable and recoverable hosting baseline. Prioritize recoverability and optional third-party APIs without premature distributed-systems complexity.

This document does not authorize purchases, production deployment, production migrations, or processing real personal data.

## 2. Architecture decisions

1. Event Core remains sole owner of canonical CRM/Finance APIs, persistence, identity/session integration and audit.
2. Local Admin is a client; no independent CRM/Finance write path.
3. PostgreSQL remains the canonical relational database.
4. Railway is the preferred candidate for a future synthetic-data staging deployment, but the current application runtime is not deployable there safely.
5. Railway's managed PostgreSQL HA may provide in-platform database failover, but it is not an independent provider-level standby.
6. Keep an independently controlled backup/export domain outside Railway, with separate account and credentials.
7. Production topology and any second compute provider remain open until data residency/legal review and recovery testing are complete.
8. AI, email, messaging and third-party APIs are optional. Core CRM/Finance workflows must work without them.
9. Infrastructure is reproducible from version-controlled configuration. Secrets and secret-bearing state are never committed.
10. No Kubernetes or distributed database in v1 without measured need.
11. Production gates remain closed until application security and operational acceptance pass.

## 3. Candidate topology

- **Future Railway staging:** only after the Event Core HTTP application is composed and protected; synthetic data only.
- **Railway PostgreSQL:** evaluate managed PostgreSQL HA, PITR and connection pooling; enablement and restore behavior must be tested. HA is internal to Railway and does not satisfy provider-level disaster recovery by itself.
- **Independent backup domain C:** encrypted PostgreSQL logical/base backups and WAL where supported, file/object exports and integrity manifests; separate provider/account and credentials.
- **Recovery compute B:** an alternate provider or independently controlled environment capable of restoring the application and database exports. Exact provider and region remain undecided.
- **Independent control plane:** DNS, monitoring, alert delivery and emergency access documentation; must not depend solely on Railway.
- **Integration plane:** AI Gateway and third-party adapters, outside critical transaction paths.

Do not claim A/B provider independence by deploying multiple Railway services or regions. Distinct regions inside Railway may reduce some regional risks but do not protect against provider/account/control-plane failure.

## 4. Runtime readiness (blocking)

The repository audit on 2026-11-01 found that neither current server entrypoint is a safe KEY OS Railway target:

- Event Core `server/src/server.mjs` is the marketing/webhook and optional voice-ingress candidate. It does not mount the CRM handler, login/session routes or Finance API. CRM path requests return 404 because no `crmHandler` is supplied.
- Local Admin `src/server.mjs` is a loopback-only local demo backed by `LocalJsonRepository`; its health endpoint explicitly reports `LOCAL_DEMO_ONLY` and `productionConnected: false`. Its PostgreSQL adapter is not wired into the active server.
- Browser UI persistence is not yet connected to the canonical Event Core PostgreSQL API.
- Employee login/password verification, real Argon2id integration, manager/admin MFA, trusted-principal/CSRF/Origin composition and D-05 policy enforcement remain incomplete.
- Finance repositories/read model are not exposed through protected HTTP routes; CFO Cockpit is not yet connected to them.

Therefore no Dockerfile, Railway config-as-code manifest or deployment command should point at either current server entrypoint as the KEY OS service. See `RAILWAY_STAGING_READINESS_AUDIT_2026-11-01.md` for source paths, evidence and the ordered closure plan.

## 5. Initial capacity hypotheses

For a future synthetic-data pilot only; not guaranteed capacity. Do not directly translate VPS sizing into Railway resource settings; measure actual CPU, memory, storage, egress and database workload.

| Component | Initial target |
|---|---|
| Event Core runtime | Start with conservative limits appropriate to observed Node workload; benchmark under representative synthetic load |
| PostgreSQL | Select plan/resources after measuring database size, connection count, query latency and backup/restore duration |
| Property files | Use object storage, not ephemeral container filesystem; measure current and projected volume up to 100 GB |
| Independent backup | Capacity based on database size, file volume, retention and change rate |

## 6. Data and recovery

### PostgreSQL
- Confirm repository/runtime PostgreSQL compatibility before selecting the Railway template/version.
- Evaluate Railway PostgreSQL HA, PITR and connection pooling; these are not assumed enabled by default.
- Configure and monitor backups, archive age, restore-test status and storage capacity.
- Export a second encrypted copy outside Railway with independent credentials.
- Define the restore-to-alternate-provider procedure and test it with synthetic data.
- Alert thresholds must be derived from the owner-approved 60-minute RPO objective and verified recovery behavior, not treated as proof by themselves.

### Files
- Use a storage abstraction compatible with S3 semantics.
- Railway Buckets are a candidate for synthetic staging files, not an approved sole repository for important business documents.
- Current Railway Bucket documentation lists server-side encryption, object versioning, object lock and lifecycle configuration as unsupported. Do not assume WORM/immutability, version retention or automatic expiry.
- Buckets are private S3-compatible storage, but are not on Railway private networking; uploads from a Railway service incur service egress even though bucket egress is free.
- Bucket region is fixed at creation. Select the intended region before creating any bucket.
- Maintain an independent copy/export outside Railway, with integrity checks and separate credentials/deletion protection.
- Never expose bucket credentials to the browser. Use backend authorization or short-lived presigned URLs.
- Before real client/property-owner documents are accepted, choose a storage design with suitable encryption, retention, versioning and recovery controls, then review legal/data-location constraints.

### RPO semantics

The owner-approved RPO ≤ 60 minutes is a recovery objective for the accepted first-slice scope, not a demonstrated capability. For the currently accepted first-slice scope, measure the latest recoverable timestamps for PostgreSQL business state and audit state separately; the effective RPO is the older required recovery point. Object/file recovery is excluded until that domain is implemented, enabled and accepted. If a future release enables files, include their recovery point in the effective RPO.

### RTO semantics

The owner-approved RTO ≤ 4 hours is a recovery objective for the accepted first-slice scope, not a demonstrated capability. For the currently accepted first-slice scope, measure from incident declaration until login/session restoration, CRM read/write, required access-control checks and audit-write verification all pass. Finance, deal/contract, showing/feedback, calendar and document/file access are excluded unless separately implemented and accepted. The current [Disaster Recovery Runbook](DISASTER_RECOVERY_RUNBOOK_V1.md) governs the non-executable recovery scenario and evidence boundary; this design document does not authorize failover or production operations.

## 7. Failover

1. Declare incident and appoint incident commander.
2. Determine whether the outage is an application, database, regional, account or provider-wide event.
3. Use Railway's documented HA failover only for the database failure modes it covers; verify database and application recovery separately.
4. For provider/account/region-wide recovery, use the independent backup domain and alternate recovery compute.
5. Verify backup age, database recovery point and object/file integrity before restoring service.
6. Start application services; validate configuration, secrets, migrations and connectivity.
7. Switch traffic only after database and application checks pass.
8. Run business smoke tests; record actual RPO/RTO.
9. Do not automatically fail back. Rebuild/reseed and perform controlled role reversal.

**Stop condition:** if data integrity or the recovery point cannot be established, do not resume writes.

## 8. Security and legal boundaries

- PostgreSQL is private-network-only; no public listener unless a documented, approved exception exists.
- HTTPS for user ingress; administrative access through restricted channel and MFA.
- Secrets in protected platform variables/secret manager; never in Git, images, CI logs or browser bundles.
- Backup credentials are independent from application/platform administrator credentials.
- Backup deletion protection/immutability where supported.
- Logs are redacted and must not become a shadow store of client PII.
- Classify personal, financial, confidential and non-personal data before selecting jurisdictions or cross-border copies.
- Railway documents EU West in Amsterdam and states that services/volumes run in the selected region, while Railway's own processing primarily occurs in the US. Review DPA, subprocessors, logs, support access and internal copies; region selection alone is not an EU-only processing guarantee.
- This design does not itself establish 152-FZ compliance or authorize cross-border transfer. Obtain current legal review for each data flow and storage location before any real personal data is placed on Railway.
- Do not send client identities, phones, addresses, deal documents or financial records to external AI by default.

## 9. Portability

- Containerized services with pinned versions and reproducible builds.
- Standard PostgreSQL and documented migrations.
- S3-compatible storage adapter; no provider-specific object API in domain logic.
- Infrastructure configuration as code; remote state encrypted and access-restricted.
- Document DNS, TLS, firewall, backup, restore, monitoring and secret rotation.
- Maintain a tested Railway exit/export procedure and periodic restore to an alternate provider.

## 10. Cost envelope

No reliable Railway total-cost estimate is approved yet. Railway's published Pro subscription is $20/month and includes $20 of resource-usage credit; additional usage is billed when consumption exceeds the included amount. Published resource rates include RAM, CPU, volume storage and service egress. Railway Buckets are billed separately by stored GB-month; bucket egress is free but service-to-bucket upload traffic can incur service egress. A 100 GB bucket would be about $1.50/month for storage alone at the published $0.015/GB-month rate, excluding compute, service egress, independent copies, taxes, FX and other services. This is not a total infrastructure quote. Build a 12-month estimate from measured workload before purchase approval.

## 11. Production gates

No production deployment or real client data until:
- trusted employee authentication/session and MFA controls are complete;
- CSRF/Origin and resource-level authorization are enforced;
- Finance and CRM routes pass positive and negative authorization tests;
- production migration/rollback procedures are reviewed;
- secrets, TLS, backups, restore, monitoring and incident access are verified;
- data classification and jurisdiction/legal review are approved;
- independent backup and alternate-provider recovery are implemented;
- synthetic-data recovery rehearsal proves RPO ≤ 60 minutes and RTO ≤ 4 hours;
- owner explicitly approves production activation.

## 12. Open decisions

- Confirm Railway account/workspace plan, contracting entity, payment availability and full monthly cost.
- Complete the Event Core protected HTTP runtime and Local Admin API-only client integration before staging.
- Approve or reject Railway for any real personal data after 152-FZ/DPA/subprocessor review.
- Select independent backup provider/account and alternate recovery compute.
- Confirm whether RTO applies 24/7 or business hours; until decided, design response as 24/7.
- Confirm whether 100 GB is current total or first-year growth.
- Assign operational owner/on-call coverage.
- Finalize backup retention from measured data volume/change rate.
- Select DNS/control-plane provider independent of Railway.


## Source integration checkpoint — 2026-12-13

Since the original 2026-11-01 runtime audit, the repository now contains a clean-main Event Core auth/CRM candidate slice (PR #163), manager/admin MFA and Local Admin API client/proxy (PR #164), and a bounded exact-money Finance repository guard (PR #165). This is source-level integration only. No local Node/PostgreSQL acceptance, deployment-image validation, restore rehearsal or production security approval is claimed. The runtime remains internal-only and the original deployment gates remain in force.


## Current-main reconciliation — 2026-12-24

This document remains an infrastructure proposal, not an approved deployment plan. The 2026-12-13 source-integration checkpoint above is historical and must not be used as the current runtime inventory. Current repository visibility is `PUBLIC`; product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Current auth/CRM source composition and acceptance boundaries are recorded in `docs/architecture/REPOSITORY_STATUS.md`, while current source presence and wiring are recorded in the main implementation catalog and source manifest. No hosting provider, production topology, production database, real-data processing, deployment, backup provider or recovery objective has been approved by this document. The original Railway preference remains a candidate only; it is not an authorization or evidence of provisioning.

## Current-main portability clarification — 2026-12-24 (G127)

The portability principles above (containerized services, PostgreSQL, S3-compatible storage and independent copy/export outside the hosting provider) are infrastructure design requirements. They do not establish an application-level CRM import/export function, a database portability package, a user-accessible data export, a completed backup/restore drill or an approved retention/erasure process. Current Event Core CRM HTTP and Local Admin BFF/UI have no general import/export routes; the narrow attachment signed-URL primitive remains unmounted and storage-disabled. Treat portability as **DESIGN REQUIREMENT / IMPLEMENTATION AND RECOVERY ACCEPTANCE NOT ESTABLISHED**. No provider, database, backup, export, storage or deployment operation was run.


## 9. Owner approval and current implementation boundary — 2026-12-30

The owner approved RPO ≤ 60 minutes and RTO ≤ 4 hours for first-slice PostgreSQL business/audit state and accepted authentication/CRM workflows. RPO is the older of the required PostgreSQL business-state and audit-state recovery points. RTO runs from incident declaration until login/session restoration, CRM read/write, access-control checks and audit-write verification pass. Files/object storage and deferred Finance, deal/contract, showing/feedback, calendar and external-integration domains are excluded until separately implemented and accepted.

This approval does not select or authorize a provider, region, backup account, key custody model, retention, WAL/PITR configuration, recovery compute, monitoring, spending or deployment. OPS-01 remains `$0`; OPS-03 operational appointments are unassigned. Independent backup/recovery and monitoring remain unimplemented. No measured RPO/RTO or compliance claim is permitted until an approved design is provisioned and recovery exercises produce evidence.


## OPS-03 — temporary single-owner model (owner decision, 2026-12-30)

The owner approved one person temporarily covering incident command, infrastructure operations, application recovery verification and communications for the first-agency internal CRM. The decision approves the role model only: `SINGLE_OWNER_MODEL_APPROVED / NAMED_OWNER_PENDING`. No person is appointed and no on-call availability is established until recorded in a protected operational register; names and contacts do not belong in this public repository.

The same person performing operations and verification means independent verification is absent. Preserve timestamped recovery evidence and require separate owner acceptance before any production/live-pilot authorization. This is not equivalent to independent technical verification and does not grant break-glass, failover/failback, provider, spending or deployment authority. OPS-03 remains open pending named appointment; OPS-01 remains `$0`, independent recovery design and monitoring remain unimplemented, and no production/live-pilot readiness is implied.

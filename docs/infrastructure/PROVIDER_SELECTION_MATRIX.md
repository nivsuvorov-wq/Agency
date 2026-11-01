# KEY OS — Provider Selection Matrix

**Status:** Evaluation framework; no provider selected.  
**Date:** 2026-11-01.

## 1. Selection rule

Do not choose from headline VPS price alone. A/B must be different providers and physical failure domains. C must have independent credentials and deletion controls. Confirm legal suitability of each data location before placing personal data there.

## 2. Public candidate evidence

These are leads from public pages checked 2026-11-01, not endorsements, verified service-level commitments or purchase recommendations.

| Candidate | Published example | Location evidence | Initial role |
|---|---|---|---|
| Drechthosting | Cloud VPS 4: 4 vCPU, 8 GB, 100 GB, from €10.45/month excl. VAT | EU; exact DC to confirm | EU technical candidate |
| Globestar Solutions | 4 vCPU, 8 GB, 80 GB from €12.59/month | Helsinki, Nuremberg, Falkenstein listed | EU technical candidate |
| netcup | VPS 1000: 4 vCore, 8 GB, 128 GB; €14.50 excl. VAT / €16.68 incl. VAT with 12-month term | Exact selected DC to confirm | EU technical candidate |
| Cloud4U | Corporate cloud platform; locations listed in Moscow, Novosibirsk, Amsterdam, Frankfurt and Istanbul | Multiple jurisdictions/DCs advertised | Multi-location candidate; clarify independence |
| Selectel | Russian VPS/cloud offering | Russian locations; selected DC to confirm | Russian-resident data candidate |

Sources:
- https://www.drechthosting.nl/en/vps-virtual-private-server/
- https://www.globestar.nl/en/compute/vps
- https://www.netcup.com/en/server/vps
- https://www.cloud4u.ru/en/about/infrastructure/
- https://selectel.ru/services/cloud/servers/vps-russia/

Prices, taxes, availability and terms can change. Confirm final checkout price directly. Two regions at one provider do not protect against provider/account failure.

## 3. Due-diligence questionnaire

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

## 4. Scoring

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

## 5. Required output before purchase

- Two viable A candidates.
- Two viable B candidates from different providers and physical sites.
- At least two C backup options with independent credentials and deletion protection.
- Written 12-month total-cost comparison.
- Legal review of data classification and each proposed jurisdiction.
- Synthetic-data connectivity and PostgreSQL replication proof of concept.
- Provider exit/export test.

No accounts or paid resources are activated as part of this evaluation.

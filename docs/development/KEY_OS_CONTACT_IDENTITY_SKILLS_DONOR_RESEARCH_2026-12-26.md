# KEY OS contact identity — skills and donor research

Date: 2026-12-26  
Scope: Pilot 4D — read-only legacy collision preflight and safe migration/cutover proof.  
Repository: `nivsuvorov-wq/Agency`, candidate branch only.  
Decision boundary: research and candidate engineering guidance; not approval for production PII, merge/unmerge, review actions, or legacy index retirement.

## 1. Problem statement

Pilot 4A/4B already introduced canonical contact identity points, shared transactional intake, provisional contacts, review candidates, and canonical first-slice reads. The next concrete problem is not generic duplicate detection: it is proving whether historical `key_contacts.phone/email` values can be represented safely in the canonical identity model before any legacy uniqueness constraint is changed.

The preflight must:
- be read-only and run against a consistent snapshot;
- identify invalid legacy values and normalized collision groups;
- report counts and opaque contact IDs only (never raw phone/email or normalized values);
- be deterministic and reproducible;
- not mutate records, schema, constraints, or indexes;
- distinguish data-quality findings from migration blockers;
- leave every legacy unique index in place until explicit cutover evidence and approval exist.

## 2. Skills research

Skills source: `wshobson/agents`, MIT root license, pinned repository commit `6bd882757248cbe78282d8625b61fec169bf3045`. These are external skill documents reviewed as methodology; they are not installed into ChatGPT or invoked as executable agents.

| Skill | Source file SHA | Relevant practices | Decision |
|---|---|---|---|
| `database-migration` | `c5a4e4273866a7dd4e8bfd09ab2224300ac06475` | Expand/contract, backward-compatible writes, backfill, read cutover, delayed legacy-column retirement, transaction and rollback thinking | **ADAPT** — use phased migration gates, but reject simplistic examples that drop old columns/indexes immediately or assume full-table in-memory transforms |
| `postgresql-table-design` | `40133536f73d0d345dd159d41c2e2b93c0a67bd6` | PostgreSQL MVCC, constraints/index semantics, transactional DDL caveats, concurrent index operations, FK indexing, expression/partial indexes | **ADOPT** — use PG-specific review checklist and real PG16 acceptance; distinguish operations that cannot run inside a transaction |
| `data-quality-frameworks` | `ba8a3922b5ddeaa9e9508148b1fd8e31aa487c16` | Completeness, uniqueness, validity, consistency; schema/column/cross-table checks; incremental tests and versioned contracts | **ADAPT** — implement native SQL/Node assertions in the existing pipeline; do not add Great Expectations/dbt to this Node/PostgreSQL application solely for one preflight |
| `gdpr-data-handling` | `64758cf426e4658794657dce2fa1891e15edabd8` | Data minimization, access controls, retention limits, privacy by design and data-subject-rights awareness | **ADAPT** — use minimization and retention review as design gates; skill examples are generic templates, not legal advice or a substitute for an approved processing/retention policy |
| `debugging-strategies` | `2ea9e9ce7420c26faba5635522e0d0c6e1aa65d6` | Reproduce, isolate, hypothesis, test, verify, document root cause | **ADOPT** — one hypothesis and one verified change per failing check |
| `sql-optimization-patterns` | `c3aff4f18a5ec34fba65b8ba869b2eeabbfb58e1` | Explicit projections, query-plan inspection, selective indexes, avoid blind optimization | **ADAPT** — preflight query should project only required columns and be measured on synthetic data; no speculative indexes |

The skills repository is MIT-licensed, but individual skill guidance is not treated as executable authority. It is inspected, adapted to the repository's runtime, and recorded with provenance. The database-migration skill contains unsafe-for-this-context shortcuts (e.g. direct old-column removal and simplistic backup-table restoration); these are explicitly not adopted.

## 3. Donor research

### 3.1 Twenty CRM — mature record merge workflow

Repository: `twentyhq/twenty`; current reviewed main commit `b2182fd7938659c5678b0affb13f76d403f9684c`. GitHub API reported license `NOASSERTION`; legal compatibility is therefore **not established**, and no code is copied.

Reviewed source:
- `common-merge-many-query-runner.service.ts`, blob `7362384ace64daec33fe3d533bfd4c56f3d916a0`
- `merge-many-records.service.ts`, blob `995e2e7094d263ab88183968c38d6f5da2c13a3e`
- `merge-field-values.util.ts`, blob `fcb08c6cfdb9b720699a8da853568a621e39dca8`
- `default-merge-field-value.util.ts`, blob `772ea4a07cdbe133e4e6275616d408a0d9e6cc54`
- `assert-merge-many-args.util.ts`, blob `ff79e69a6473f1b9eda909d6440434d3cb7fb726`
- merge utility tests: `merge-field-values.util.spec.ts` blob `a766458f61b4bf04cf3b255b12540a518fb9b2c3`, `default-merge-field-value.util.spec.ts` blob `022d621023fc1a2782ab08b8cf4db5479d7298fd`, `find-record-keys-changed-by-merge.util.spec.ts` blob `afa4b4b064419b68d797d73ad47f4cbadf4fc543`.

**Useful patterns (ADAPT):**
- dry-run merge preview before destructive execution;
- validate at least two records, max batch size, UUIDs, priority index and allowed input keys;
- protect values the actor cannot read from being silently discarded;
- apply field-type-specific merge semantics rather than one generic overwrite;
- move related records inside the same transaction;
- detect duplicate unique-key groups among related records and soft-delete conflicting related rows;
- perform survivor update and source deletion in one transaction, verifying all intended source rows were deleted.

**Reject for current pilot:** actual merge implementation and its delete semantics. KEY OS has not approved survivor selection, unmerge/compensation, relationship conflict handling, review permissions or audit semantics. Twenty's source is TypeORM/NestJS and not portable as code. The current task is read-only preflight, not record merge.

### 3.2 Splink — probabilistic record linkage

Repository: `moj-analytical-services/splink`, MIT license, active main branch reviewed 2026-12-26. Representative source:
- deterministic matching example `deterministic_dedupe.nb.py`, blob `112179f267d2fca02436e209cd1f3cf283e7a72d`;
- real-time pair scoring example `real_time_record_linkage.nb.py`, blob `4d7211fe10392bd24493963bd76dc09aeb7987fd`;
- clustering implementation `clustering.py`, blob `833922acf3110433ac087c11d5c8113dfe247bea`;
- one-to-one clustering `one_to_one_clustering.py`, blob `c7ae03979faf8f9912514d11838c92df1abb84f7`.

**Useful patterns (ADAPT):**
- keep deterministic rules distinct from probabilistic scoring;
- inspect candidate-pair volume/blocking before matching;
- score uncertain pairs rather than treating one shared attribute as identity proof;
- use explicit thresholds and inspect cluster outputs;
- one-to-one constraints matter when linking systems where a source is known duplicate-free.

**Reject for KEY OS runtime now:** adding Python/Splink and probabilistic cluster assignment to the 10-agent MVP. The current product's requirement is safe candidate discovery and human review; the current exact phone/email normalization and collision review model is simpler, auditable and avoids false-positive automatic merges. Revisit only if measured data shows fuzzy matching is a product requirement and the team can own calibration/evaluation.

### 3.3 Dedupe — human-labelled fuzzy matching

Repository: `dedupeio/dedupe`, MIT license; latest inspected repository push was 2025-07-29. Reviewed:
- `dedupe/api.py`, blob `f89012cbbf10adf8d2f3db4a46c344f6f6b2ef99`
- `dedupe/clustering.py`, blob `f6e148ce7296b120456be506a8bfc4a8b96ee3a1`
- `tests/test_dedupe.py`, blob `be49c39ed07698a703cbd4190086cfced59f9502`
- `tests/test_labeler.py`, blob `8bbc2eab5d9e8e917cbd8a224963a6b6a7ad19c9`.

**Useful patterns (ADAPT):**
- human-labelled positive/negative record pairs;
- candidate blocking/fingerprinting to avoid all-pairs comparison;
- keep pair scores and cluster confidence separate from identity truth;
- tests cover connected components, threshold behavior and matching edge cases.

**Reject for current pilot:** Python/scikit-learn/numpy/scipy stack and fuzzy matching in production. It is a possible future offline research tool only if manual review shows exact phone/email is insufficient. No model or auto-merge is justified by current evidence.

### 3.4 Zingg — scalable entity resolution

Repository `zinggAI/zingg`, AGPL-3.0, Spark-oriented, current product positioning includes probabilistic matching and labeled pairs. **REJECT** for current KEY OS integration: AGPL network-copyleft obligations require separate legal review; Spark/model training is disproportionate to the current 10-agent application; no need to add a distributed data platform to run a small read-only migration preflight. Retain as a research reference only.

## 4. Comparative conclusion

| Need | Best evidence | Decision for KEY OS |
|---|---|---|
| Legacy data quality and migration gates | Database Migration + PostgreSQL Table Design + Data Quality skills | Native read-only SQL preflight, explicit reconciliation counts, staged expand/contract; keep indexes |
| Collision candidate discovery | Existing canonical exact phone/email normalizers; Dedupe/Splink as future alternatives | Exact normalized collision groups only for current preflight; no probabilistic inference |
| Human review and safe eventual merge | Twenty merge preview, field-specific conflict handling, permission-aware preservation, transactional relation migration | Keep review queue and merge disabled until Issue #33 policies and dedicated tests close |
| PII/privacy | GDPR skill principles | Counts and opaque IDs only; never export raw/normalized PII in reports/logs; retention policy remains owner decision |
| Runtime choice | Current Node.js + PostgreSQL 16 acceptance lanes | No new Python, Spark, dbt, Great Expectations or ML dependency |

## 5. Pilot 4D implementation gates

1. **Read-only guarantee:** preflight opens a repeatable-read, read-only transaction; it must not write temp tables in the source DB, create indexes, mutate rows, or alter schema.
2. **Synthetic-first:** acceptance fixtures include null/blank, malformed phone/email, exact duplicates, formatting-only duplicates, phone-to-A/email-to-B split collision, unique identities, and duplicate legacy IDs.
3. **Reconciliation:** total input rows = clean + invalid + collision-participating contacts under clearly defined non-overlapping classification; phone and email dimensions reported independently; combined contact count deduplicated.
4. **Privacy:** report contains only counts, collision kind and opaque contact IDs. No raw phone/email, normalized value, email hash or phone hash.
5. **Determinism:** stable ordering; repeated execution against same snapshot yields byte-equivalent JSON report.
6. **No false claim of migration readiness:** any collision/invalid-value count is surfaced as a finding; zero collisions is necessary but not sufficient for cutover.
7. **Migration proof:** fresh install and legacy-upgrade paths, old/new writer-read parity, unique-index compatibility, rollback rehearsal and post-migration reconciliation all pass on PostgreSQL 16.
8. **Index retirement:** separate future approval and separate release gate; not part of this pilot.

## 6. Current decision

**Proceed with Pilot 4D only as a read-only synthetic preflight and migration proof.** Do not expand scope to fuzzy matching, manager review UI, merge/unmerge, or index retirement. Before implementation, compare the preflight code already present in the branch against these gates; do not assume it passes merely because a file exists. If it leaks normalized values, mutates source state, lacks transaction consistency, or cannot reconcile counts, fix it test-first.

Issue #33 remains OPEN. Reviewer authorization, contact-point retention/privacy, survivor and unmerge semantics are still owner-policy blockers. PR #219 stays Draft/Open/Unmerged; `main` unchanged; no production readiness claim.

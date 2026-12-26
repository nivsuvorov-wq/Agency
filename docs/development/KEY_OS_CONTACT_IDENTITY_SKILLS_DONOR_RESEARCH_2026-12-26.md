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


### 3.5 Legacy Customer Data Migration Pipeline — deterministic conflict grouping

Repository: https://github.com/unmyx/legacy-customer-data-migration-pipeline, reviewed `main` commit `59a6a137f2f3aa7ce361297d40b90caa91b7c1ff`; Python; 0 stars / 0 forks at review; last push 2026-10-02; no root LICENSE file found. README describes it as an independent portfolio project and reports 385 passing tests / 53 PostgreSQL integration tests; these counts are upstream claims and were not independently executed in this review.

Reviewed:
- `src/legacy_migration/resolution/grouping.py`, blob `90b92bb21770de52c8431f8b1f0ab4938236471f`.
- `src/legacy_migration/resolution/merge.py`, blob `37f5c2f85f4ea4fbab41c026ea6eabf4524d9bcd`.
- `src/legacy_migration/resolution/resolver.py`, blob `17f983cae532ad8e6600b9bc8930b3b3c3ff8898`.
- `tests/unit/test_resolution_review.py`, blob `d08965dcb4c36998840529b7689f436187baae50`.
- `tests/unit/test_ground_truth_resolution.py`, blob `afd01aca17aaa918cb6652607b79c77ce86e0010`.

**Useful (ADAPT conceptually):**
- Deterministic connected components per matching rule, kept separate by evidence type.
- Partial overlap between otherwise distinct phone and email groups is represented as a conflict; the affected records stay separate and are flagged for review.
- Near-duplicate evidence is distinct from deterministic identity evidence and never silently merges records.
- Ground-truth synthetic fixtures assert exact membership, conflict membership and one-owner-per-source-row invariants.
- Field-level provenance tracks which source supplied each canonical field.

**Reject source-code reuse:** no license was found, the project is a small unmaintained/low-signal portfolio repository, it is Python/SQLAlchemy rather than Node/pg, and its migration use case differs from an operational CRM preflight. README-reported test counts are not independently verified. Use the high-level conflict model and test oracle ideas only; do not copy source or introduce Python runtime.

**Decision:** ADAPT the partial-overlap conflict model and deterministic synthetic-oracle tests into the read-only preflight; REJECT code/dependency reuse. This is a lower-maturity pattern donor, not a production authority.

### 3.6 Atomic CRM — contact merge implementation

Repository: https://github.com/marmelab/atomic-crm, reviewed `7ebab3fdc99f6af907fe228bc5b0f28471747b18`; 1,529 stars / 954 forks; TypeScript; MIT; active at review.

Reviewed:
- `supabase/functions/merge_contacts/index.ts`, blob `aa56ca16af00c92c388fd16c379e94a862990511`.
- `supabase/functions/merge_contacts/replaceContactId.ts`, blob `173e4822fd583e6501939856e99e2c862823d8c3`.
- `supabase/functions/merge_contacts/replaceContactId.test.ts`, blob `30a823dfdb69bf393b422d8a24a7dcf8515f37c3`.
- `src/components/atomic-crm/providers/commons/mergeContacts.ts`, blob `5de5b5352d7e9e752a68251bfd922c5619eb7b9e`.
- `supabase/migrations/20251204172855_merge_contacts_function.sql`, blob `81ffd928014ad7970f4bfef9fda70505c0561c7e`.
- `supabase/migrations/20251204201317_drop_merge_contacts_function.sql`, blob `80da0658467036aa84c67673d3982aac1699f631`.
- `.claude/skills/backend-dev/SKILL.md`, blob `b6cbf6841fdf64115d164ec56ff27b6e6c369e73`.
- `.claude/skills/writing-migrations/SKILL.md`, blob `d444085ec52904b688bb33a09374c4491887dc86`.

**Useful (ADAPT):** the Edge Function version moves task, note and deal relationships and updates the survivor inside one database transaction; it has an explicit authenticated/RLS execution context and a focused regression test for bigint/number relation-array normalization. This supports a transaction-boundary and relationship-inventory checklist for any future manual merge.

**Reject direct implementation:** the React dataProvider variant runs independent writes concurrently without one transaction; the Edge Function variant still lacks a preview/dry-run, optimistic version guard, deterministic row locks, append-only merge audit, idempotency key and compensating unmerge journal in the reviewed path, and hard-deletes the losing contact. These conflict with KEY OS's unresolved merge policy and reversibility requirements. The SQL-function migration was later dropped in favor of the Edge Function path; no reason is inferred beyond the migration's explicit note.

**Skill disposition:** Atomic's `backend-dev` guidance for Supabase Edge Functions and RLS is stack-specific; adapt only its auth-before-handler and atomic multi-table mutation checks. Its `writing-migrations` skill is a specialized deploy-time Supabase worktree process, not a general PostgreSQL migration skill; reject for KEY OS migration-runner work.

**Decision:** ADAPT transaction boundaries, explicit relationship inventory and narrow relation-array tests; REJECT destructive merge semantics and runtime/code/skill installation. Manual merge remains gated by Issue #33 and is not part of Pilot 4D.


## 7. Validation donor review — G402 follow-through

This review is deliberately separate from the exact-match/deduplication decision. The current issue is inconsistent writer validation, not a request to add a new validation policy.

### 7.1 `libphonenumber-js` (MIT) — ADAPT as a future evaluation candidate, not installed

Source: https://github.com/catamphetamine/libphonenumber-js (primary project repository is now GitLab: https://gitlab.com/catamphetamine/libphonenumber-js); documentation reviewed 2026-12-26:
- `isPossible()` checks parseability and number length, not whether the digit pattern is valid.
- `isValid()` checks length plus digit-pattern metadata.
- Default `min` metadata omits precise digit-pattern regexes, so `isValid()` effectively behaves like a length check; `max` metadata adds the more complete patterns.
- National-format parsing requires a default country/region; international numbers can carry a calling code.
- The project warns that strict metadata can become stale as number ranges are assigned, potentially rejecting newly valid numbers.

**KEY OS decision:** do not add it until the owner defines supported countries, default region, extensions, and whether the business needs "possible" or stricter "valid" semantics. Its APIs are useful precisely because those two meanings are distinct; a generic 5–20 digit guard is not equivalent to either. No dependency added.

### 7.2 `validator.js` (MIT) — ADAPT validation-only concepts; REJECT its normalizer as an identity canonicalizer

Source: https://github.com/validatorjs/validator.js; documentation reviewed 2026-12-26:
- `isEmail` has explicit options (including TLD requirement, UTF-8 local part, IP-domain allowance and display-name handling); the accepted grammar is therefore a policy choice.
- `normalizeEmail` is a sanitizer/normalizer, not a validator.
- Its default lowercasing of the local part may conflict with the theoretical case-sensitive local-part behavior allowed by SMTP; it must not silently define KEY OS identity equality.

**KEY OS decision:** keep syntax validation separate from canonical identity normalization. If an email policy is approved, evaluate a validation-only adapter with an explicit option set and characterization corpus. Do not replace `email-v1` or change the shared-identifier equality key by adopting a library default. No dependency added.

### 7.3 Current writer contract — characterized, not unified

The existing manual writer tests already assert its current 5–20 normalized-digit phone guard and basic email-shape regex. New provider writer characterization tests assert that the provider path currently accepts a non-empty four-digit normalized phone and malformed non-empty email text, because its versioned transforms are not validators. These tests document behavior; they do not declare it desirable or freeze a future policy.

**Next gate:** owner decision on supported phone regions/default region, extensions, and validation strictness. Until then, no validator dependency, no change to provider/manual acceptance behavior, and no "valid contact" or migration-ready claim. Keep the legacy preflight's `formatValidation: not_performed`.

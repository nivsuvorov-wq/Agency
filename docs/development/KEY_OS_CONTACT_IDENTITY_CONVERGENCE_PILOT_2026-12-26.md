# KEY OS — contact identity convergence pilot

**Status:** PILOT 4A AND 4B IMPLEMENTED / FOCUSED ACCEPTANCE VERIFIED / REVIEW POLICY AND CUTOVER GATES OPEN  
**Date:** 2026-12-26  
**Scope:** first-agency CRM candidate, synthetic data and disposable PostgreSQL only.  
**Authority:** Issue #33's owner-approved invariants govern; this pilot does not approve unresolved production policy, real-data migration, deployment or PR merge.

## 1. Why this is the next pilot

The manager task workload pilot is implemented and its focused PostgreSQL/browser/CRM acceptance passed. The next higher-severity first-agency data-integrity gap is the split contact-intake model: the provider ingress and manager's manual lead form use separate legacy writers, while a collision-safe contact-point intake helper exists but is not composed into the runtime.

This is not a cosmetic duplicate warning. Depending on intake channel, the same normalized phone/email can be silently attached, rejected by a global unique index, or represented by a separate contact-point proof. That inconsistency can corrupt the relationship between enquiries and people.

## 2. Source inventory — verified on `feat/agent-provisioning-clean-main`

### Active ingress paths

1. **Provider/form ingress**
   - `server/src/server.mjs` composes `createLeadRepository(pool)` from `server/src/repository.mjs`.
   - The ingress adapter receives this repository; `repository.mjs::acceptLead` reads `key_contacts.phone_key` and `lower(email)`, then updates/reuses a matching contact or inserts a contact into the legacy columns.
   - It records identity field conflicts in `key_leads.raw_metadata` and translates collisions with the legacy unique indexes to `contact_identity_conflict`.

2. **Manual lead creation**
   - `server/src/first-slice-crm-runtime.mjs` composes `createManualLeadRepository(pool)`.
   - `manual-lead-repository.mjs` independently reads `key_contacts.phone_key` / `lower(email)`, inserts phone/email into the legacy columns and maps unique-index conflicts to the same error.
   - This is the active manager-created lead path in the first-slice CRM.

3. **Collision-safe helper**
   - `server/src/contact-identity-intake.mjs` contains normalization, opaque identity locks, contact-point matching, provisional-contact creation and review-case insertion helpers.
   - It is not imported by `server.mjs`, `first-slice-crm-runtime.mjs`, `repository.mjs` or `manual-lead-repository.mjs`. No active ingress writer calls it.
   - The isolated `spikes/contact-identity-review` repository proof is provenance and is not the active runtime writer.

### Schema and readers

- `server/sql/migrations.manifest.json` includes `026_contact_identity_review.sql` in the candidate's contiguous migration manifest.
- Migration 026 adds `key_contact_points`, review-case/candidate and merge-history tables, backfills existing contact identifiers, and creates canonical identity-root/value views.
- It deliberately retains the legacy global phone/email unique indexes and legacy columns. It does not by itself cut over any writer or reader.
- `contact-scope-repository.mjs`, `lead-scope-repository.mjs` and `crm-repository.mjs` still join/read `key_contacts` directly. They must be reviewed as a coherent read model before new writers leave legacy phone/email columns empty.
- No active review-queue HTTP route, BFF allowlist entry or manager review UI is composed by the first-slice runtime at this point.
- Existing legacy identity data must not be re-keyed, merged or deleted as part of this candidate pilot.

### Consequence

Migration 026 plus an unmounted helper is not a completed identity workflow. Enabling only the helper would create a split-writer/split-reader system. The first implementation gate must prove all active ingress paths and first-slice read projections move together.

## 3. Binding invariants and unresolved decisions

### Already owner-approved in Issue #33

- A phone/email match is evidence for manual review, not proof of identity.
- Never silently attach a new enquiry to a matched contact.
- Never automatically merge contacts or delete either record based only on an identifier.
- Phone matching contact A while email matches contact B must preserve all candidates and require review.
- Shared family identifiers must be representable.
- Concurrent intake and retries must not lose enquiries or bypass review.
- No PII in audit metadata/logs; acceptance uses synthetic data.
- Do not retire legacy uniqueness until replacement behavior and migration have been tested.

### Candidate defaults, not production approval

The branch's `KEY_OS_CONTACT_IDENTITY_MVP_POLICY_2026-12-26.md` proposes `ru-v1` phone normalization aligned with the existing canonical phone-key contract and `email-v1` trim/lowercase. It also proposes manager-only review and non-destructive alias merge/unmerge. Treat these as candidate implementation defaults only; keep the owner decision boundary explicit.

Open Issue #33 still records unresolved policy/acceptance: normalization and versioning, reviewer permissions, contact-point privacy/retention, merge/unmerge and compensation semantics, all-ingress cutover, legacy collision preflight and rollback. Do not silently promote a candidate default to owner approval.

## 4. Donor and skill disposition

### Twenty CRM — source-level reference only

- Upstream: `twentyhq/twenty`, inspected `main` commit `1c5b8aebc25416f5490cfecfd816f5ef48e8a400`.
- The server merge service supports a dry-run preview and explicit conflict-priority selection; integration tests cover linked-record movement and field conflict handling.
- The generic merge action is guarded by update **and destroy** permissions; the UI excludes already deleted records. Its merge service delegates to the common merge runner and is not a non-destructive alias model.
- The repository is predominantly AGPLv3 (some separately identified packages are MIT). No Twenty server code is copied or adopted.
- **Adapt:** preview-before-commit, explicit survivor/conflict choice, linked-record integration tests, and permission-negative tests.
- **Reject:** destructive merge/deletion semantics, broad generic object merge framework, and direct code reuse/licensing burden.

### Existing KEY OS spike

The collision-safe spike already demonstrates transactional provisional-contact creation, candidate collection, shared identifiers, idempotency, concurrent submission serialization and rollback on a disposable PostgreSQL schema. Reuse its test scenarios as evidence, but do not assume the spike's fresh schema proves migration 026 compatibility or runtime composition.

### Skills

Continue applying the already reviewed Superpowers-derived plan-first, RED/GREEN/REFACTOR, systematic debugging, independent review and verification-before-completion methods. No new external skill is installed by this pilot.

## 5. Bounded execution sequence

### Pilot 4A — one authoritative intake contract

- Add failing contract tests proving both active ingress paths obey the same identity rules.
- Build one transaction-capable identity intake command behind the existing repository interfaces.
- Preserve provider submission idempotency and manual request idempotency separately; never collapse two distinct submissions merely because their phone/email match.
- Create a provisional contact + lead for each distinct submission and persist every matched candidate in a durable review case.
- Use deterministic, sorted advisory locks over opaque hashes; never place raw identifiers in lock keys/logs/audit.
- Keep old global indexes until the read-only preflight, writer parity and compatibility gates are complete. New candidate writes must not populate legacy unique columns if/when the contact-point writer is activated.

### Pilot 4B — compatible first-slice read model

- Migrate the first-slice lead/contact projections to the canonical identity views without widening agent record scope.
- Prove legacy contacts and newly created provisional contacts render the same authorized fields.
- Test merged-root traversal only after the merge semantics are approved and implemented; do not infer merge behavior from the presence of the SQL view.

### Pilot 4C — manager review queue, no implicit resolution

- Add a bounded manager-only review list/detail command and route with explicit action authorization before repository access.
- Agents cannot enumerate candidate contacts or review cases.
- Expose only the minimum fields needed for human review; no raw identifiers in summaries/audit metadata.
- Permit an explicit “different people / shared identifier” resolution if its reason codes and audit semantics pass the owner-approved contract.
- Do not expose a merge action until survivor choice, relationship preservation, concurrency/version checks, idempotency, audit and compensating unmerge have passed their own acceptance.

### Pilot 4D — migration and cutover proof

- Test the actual canonical migration chain through 026 on disposable PostgreSQL 16, starting from the legacy schema with synthetic collision variants.
- Build a read-only, identifier-only collision preflight; output opaque contact IDs/counts only.
- Verify backfill parity and all active ingress/readers before separately gating any retirement of legacy global uniqueness.
- A rollback plan must account for shared identifiers already accepted; blindly restoring global unique indexes is not a valid rollback after that point.

## 6. Required acceptance

- Phone-only, email-only, same-contact dual match, and phone-to-A/email-to-B collision cases all create durable review candidates and never silently attach.
- Shared family identifiers across distinct contacts are representable after the separately gated uniqueness cutover.
- Both provider and manual intake obey the same rule.
- Exact retries replay their original result; changed payload under the same idempotency key conflicts.
- Concurrent distinct submissions preserve both leads and review cases; concurrent exact retries create one result.
- Forced review-case failure rolls back contact, contact points and lead together.
- Legacy contact rows remain readable with unchanged IDs and lead/task/interaction relationships.
- Agent cannot see another agent's lead/contact or the manager review queue; manager access is explicitly authorized.
- Raw PII is absent from raw metadata, review summaries, audit metadata and logs.
- PostgreSQL 16 acceptance covers the canonical migrated schema, not only the isolated spike schema.
- Focused browser/BFF tests and the unchanged required Source Tree gates run on the exact final commit.

## 7. Safety and exit

- Candidate branch only; synthetic data and disposable PostgreSQL only.
- No production database, real client PII, index retirement, deployment, merge to `main`, or PR merge.
- Keep Issue #33 open until the integrated writer, read model, review workflow and migration acceptance pass and the owner confirms the remaining policy for real-data use.
- Do not claim production readiness from a focused pilot result.

**Next action:** execute Pilot 4A test-first, beginning with both active ingress paths and preserving the Issue #33 invariants. Stop only at an actual owner decision boundary; do not wire the helper alone or run a mixed-writer cutover.

**Exit status:** `CONTACT_IDENTITY_SPLIT_WRITER_CONFIRMED / BOTH_ACTIVE_INGRESS_PATHS_MAPPED / MIGRATION_026_AND_READ_PATH_GAP_MAPPED / TWENTY_SOURCE_REVIEWED_NO_CODE_ADOPTED / PILOT_4_SELECTED / IMPLEMENTATION_NOT_STARTED / ISSUE_33_OPEN / PR219_DRAFT / MAIN_UNCHANGED / NOT_PRODUCTION_READY`.


## 8. Pilot 4A implementation and verification (2026-12-26)

**Implemented on candidate branch, exact head `ee64e66127ce1739c93c423ab095bb8c67d926b9`:**
- Provider ingress `createLeadRepository().acceptLead` and manager manual intake `createManualLeadRepository().createLead` both call the same `prepareContactIdentityIntake` and `createContactIdentityReviewCase` transaction helpers.
- Both writers create a separate provisional contact and contact-point rows. Neither attaches a new lead to an existing identity match.
- Phone/email matches are collected from canonical identity views; all matched contact candidates are persisted to the review case. Phone-to-A/email-to-B remains a multi-candidate review case.
- Provider submission idempotency remains keyed by provider + submission ID; manual request idempotency remains separately keyed by manual request ID. Exact retries replay, changed payloads conflict.
- Opaque SHA-256-derived phone/email advisory-lock keys are acquired in deterministic sorted order. Raw identifiers are not used as lock keys.
- Review-case creation, provisional contact/points and lead creation share the caller's transaction; failure rolls back the complete intake. Manual audit event is in the same transaction and contains no phone/email.
- Legacy unique indexes and columns remain intact; no index retirement or production cutover occurred.

**Pilot 4B compatible first-slice reads:**
- `contact-scope-repository.mjs` reads contact identity through `key_contact_identity_roots` and `key_contact_identity_point_values`.
- `lead-scope-repository.mjs` list and direct-read projections use the same canonical views, preserving root contact fields and empty-string compatibility for absent phone/email.
- Existing lead ownership predicates, manager scope, field-level response shape and task/contact authorization are unchanged. `crm-repository.mjs` still uses the concrete contact row for a write-side row lock; it is not a user-facing identity projection.

**Tests and exact-head verification:**
- Added identity-intake unit coverage for normalization, opaque deterministic locks, separate provisional contacts, multi-candidate review cases, PII minimization and validation.
- Provider/manual repository tests cover same-contact and split phone/email candidates, no silent attachment, idempotent exact replay, changed-payload conflicts and transaction boundaries.
- Added migration schema assertions and canonical projection SQL assertions for lead list/direct-read and contact detail.
- Extended disposable PostgreSQL 16 acceptance for fresh/legacy migration paths, canonical point reads, provider/manual intake, identity concurrency/locking, rollback, and legacy compatibility. Updated browser acceptance fixtures to seed canonical points for legacy test contacts.
- At exact head `ee64e66127ce1739c93c423ab095bb8c67d926b9`, Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; Local Admin PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; Chromium first-agency, CRM UI/BFF, employee credential lifecycle, provisioning, opaque-session, Argon2id and migration-runner lanes passed. Fast Feedback, Local Admin authentication UI and compatibility audit passed.
- Broad Source Tree CI remains failed on legacy/deferred Event Core and Local Admin unit/contract matrices. No test or gate was removed, skipped, weakened, filtered or quarantined. This is not a green release gate.

**Not implemented / not approved:** manager review queue route/UI, reviewer permission policy, contact-point retention/privacy policy, merge/unmerge semantics, legacy collision preflight and index retirement. Issue #33 remains OPEN. No real PII, production database, deployment, merge to main or PR merge.

**Next safe action:** complete the read-only synthetic legacy-collision preflight and migration/cutover proof (Pilot 4D) while keeping legacy unique indexes. Do not expose review actions or approve merge/unmerge/index retirement without the unresolved owner policy.

**Exit status:** `PILOT_4A_AND_4B_IMPLEMENTED / BOTH_INGRESS_WRITERS_SHARE_TRANSACTIONAL_IDENTITY_INTAKE / CANONICAL_FIRST_SLICE_READS / PG16_NODE22_24_26_ACCEPTANCE_GREEN / BROAD_SOURCE_TREE_RED / ISSUE_33_OPEN / NO_REVIEW_ROUTE_OR_INDEX_RETIREMENT / PR219_DRAFT / MAIN_UNCHANGED / NOT_PRODUCTION_READY`.


## 9. Pilot 4D source review — gaps before acceptance (G398)

The existing `contact-identity-legacy-preflight.mjs` was reviewed against the donor/skill research gates. Confirmed properties: a single PostgreSQL `REPEATABLE READ READ ONLY` transaction, deterministic sorted output, explicit projection of legacy phone/email only, rollback/release on failure, separate phone/email collision groups, and explicit partial-overlap conflict groups. The report does not serialize raw or normalized identifiers. The server's standard `node --test tests/*.test.mjs` command discovers the preflight unit-test file.

The implementation is **not yet accepted**. The report itself marks phone/email format validation as `not_performed`; the current email normalizer accepts any non-empty string after trim/lowercase. Therefore malformed email values are not identified as invalid. The report also lacks the required mutually exclusive row reconciliation (clean vs unusable/unassessed vs collision-participating), and the present unit tests do not provide the full synthetic oracle as a reconciled matrix. A dedicated PostgreSQL 16 acceptance result invoking this preflight against synthetic rows on migration 026 has not yet been isolated.

Do not invent normalization or validation policy. Next, inspect the existing repository validator contracts and migration-007 phone-key semantics. If no approved validator exists, retain an explicit unassessed state and block cutover readiness rather than labeling values valid. Add failing tests for reconciliation, malformed/unassessed distinction, split collisions, determinism and privacy before changing implementation. Keep the transaction read-only, use only synthetic disposable PostgreSQL, and retain legacy unique indexes.


## 10. Pilot 4D — reconciliation implementation checkpoint (G399)

Implemented the per-dimension reconciliation partition in the preflight report: missing values, unusable values, unassessed non-collision candidates and collision-participating candidates reconcile exactly to total contacts. The report uses `unassessedNonCollisionContacts` rather than calling values clean because format validation is still explicitly `not_performed`.

Extended unit and PostgreSQL 16 acceptance assertions to cover the partition, blank/null rows, malformed phone, malformed-but-normalizable email, split phone/email collision, deterministic repeated JSON, PII non-disclosure and unchanged source rows/index definitions. This is implementation and test-authoring evidence only; exact-head CI results were pending at the checkpoint. Do not claim Pilot 4D accepted or migration ready. Next: review exact-head workflow logs, fix failures, and confirm the isolated preflight PG16 acceptance. Legacy indexes remain intact; Issue #33 remains open.


## 11. G400 — exact-head CI review

At exact head `eff81fbdf36318c76314e31be5a05639076e4ce9`, Fast Feedback, Local Admin authentication UI and CRM integration compatibility audit passed. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; Local Admin PostgreSQL 16 acceptance passed on all three; migration runner, first-agency Chromium, CRM UI/BFF, opaque-session tests, Argon2id and provisioning focused tests also passed across their configured lanes. The Event Core PG16 acceptance contains the synthetic preflight reconciliation/determinism/privacy/source-immutability assertions.

The broad Source Tree matrix failed on Node 22.23.4 and 24 due deferred/legacy contracts outside the contact identity preflight: deferred deal-document migration path and route/repository/catalogue/relation/page-layout contracts, plus legacy Local Admin finance/object-view/record-loader/showing assertions. No preflight-specific failure appeared in extracted failure lines. Node 26 source matrix and employee credential browser job were still in progress at the checkpoint. Do not mark the overall Source Tree gate green or claim the full release is ready. No tests/gates were weakened. Next: collect the two pending conclusions; retain the unrelated broad-gate failures as a separate blocker.


## 12. G401 — final Source Tree outcome

Source Tree run `51967644373` completed failed on Node 22.23.4, 24 and 26. The three broad matrices report the same unrelated deferred/legacy contract families: deferred deal-document migration path, Event Core repository/route/catalogue/relation/page-layout contracts, and Local Admin finance/object-view/record-loader/showing assertions. Employee credential lifecycle + PostgreSQL browser acceptance passed. Focused Event Core PG16 preflight acceptance passed on all three Node versions; Local Admin PG16, migration runner, Chromium first-agency, CRM UI/BFF, opaque sessions, Argon2id, provisioning, Fast Feedback, auth UI and compatibility audit also passed.

No contact-identity preflight failure appears in the extracted failure lines. The reconciliation acceptance is therefore green in the focused PG16 lane, but the overall Source Tree gate remains red and release readiness is not established. Do not weaken unrelated tests or bring deferred features into MVP merely to clear the matrix. Continue with validator/normalization contract research and retain unassessed status where no approved policy exists. Legacy indexes remain intact; no automatic contact merge.


## 13. G402 — validation and normalization contract trace

Pinned source review confirms no shared validator/normalizer exists across the current writers:

| Surface | Phone behavior | Email behavior | Validation status |
|---|---|---|---|
| Schema 001 | digits-only generated key; global unique partial index | global unique index on lower(email), no trim | storage/index semantics only |
| Migration 007 | digits-only; remove leading 7/8 only for 11-digit key | unchanged | Russian key normalization, not format validation |
| Provider writer | same 7/8 rule | trim + lowercase | no phone-format or email-syntax check |
| Manual writer | 5–20 normalized digits | simple regex ^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$ | basic intake guard, divergent from provider |
| Candidate intake | ru-v1 digits-only + 7/8; email-v1 trim/lowercase | trim + lowercase | normalization only; no syntax/country validator |

Email lookup trims/lowercases but the database uniqueness index lowercases the raw stored value without trimming. Thus current application lookup and database uniqueness do not define the same canonical equivalence relation for whitespace-padded legacy values. Phone migration 007 is explicitly Russian 10/11-digit behavior, not an international validator. Candidate normalizer version labels do not turn those transforms into approved validation policy.

Donor decision: adapt Twenty's composite phone model (number + country/calling code) and explicit field-specific validation; reject copying its global email uniqueness because KEY OS allows shared family/contact points. Twenty issue #28764 shows why donor behavior needs regression testing: its API reportedly accepted too-short/overlong phone values and silently stripped letters. Keep libphonenumber-js as a candidate only: it distinguishes possible length from numbering-plan validity, and metadata freshness affects strict validation. No dependency was added because supported countries/default-country policy, extension rules, strictness and metadata update policy are not approved.

No new validation rule is implemented. G399 preflight continues to report formatValidation: not_performed; nonempty normalized values remain unassessed, not clean. Legacy indexes remain intact; no backfill, writer cutover or auto-merge. Next: add a source-backed writer behavior matrix and differential characterization tests that document present behavior without blessing it as policy. Owner decision is required before selecting country coverage and validation semantics.


## 14. G403 — differential characterization tests

Added test-only cases to characterize current behavior across provider adapter, shared identity normalizer and manual intake. Provider adapter trims and lowercases email but does not validate syntax; the new test captures that `letters-only` phone and `not-an-email` pass its current string/presence boundary. The shared email-v1 transform is trim/lowercase only. Manual intake retains a distinct 5–20 digit phone-length guard and basic email-shape regex; new cases assert rejection before DB access. These tests describe current behavior, not approved identity policy.

No runtime code, validator, migration, dependency or business policy changed. Exact-head CI for `8cea1bd8048a218fe2d69e05023c796d9613f3f5` was queued/pending at checkpoint; tests have not been claimed as passed. Next: inspect Fast Feedback logs, fix only test defects, then expand the characterization matrix to DB migration 026 backfill/index semantics and all active readers/writers. Keep cutover blocked.


## 15. G404 — corrected characterization and exact-head verification

The provider writer characterization assertions now match the actual SQL contract: `kind` is a SQL literal, not a bind parameter. The migration 026 test now queries all four fixture IDs for source-row preservation while separately asserting that only the two colliding normalized-email points are returned. A duplicate pre-migration diagnostic declaration was removed.

At exact head `a700668f46748854ede7b950b81d49d52b7ff1c8`, Fast Feedback, Local Admin auth UI and CRM compatibility audit passed. Event Core PG16 acceptance passed on Node 22.23.4/24/26; migration runner PG16 and Local Admin PG16 passed; first-agency UI/BFF, Chromium, employee credential lifecycle/browser, Argon2id, opaque sessions and provisioning focused lanes passed.

Broad Source Tree remains red on all three Node versions due deferred deal-document, CRM catalogue/relation/page-layout and legacy Local Admin finance/object-view/record-loader/showing contracts. The exact-head logs reviewed do not show contact identity test failures. Do not weaken the broad gate or bring deferred features into the 10-agent MVP to clear it. No runtime validation policy, dependency, data migration semantics or cutover decision changed. Issue #33 stays open; PR #219 remains Draft; main unchanged.


## 16. G405 — current-main revalidation and branch provenance (2026-12-27)

**Canonical source boundary:** current `main` commit `596bdb729f09ba346de5d24e69484b5b19c48f32`. The current-main source blobs listed below were fetched from that ref. This section supersedes the following earlier G405 text that incorrectly described the PR #219 candidate branch as the active main runtime.

### Current-main active intake paths

| Surface | Current-main implementation | Current behavior |
|---|---|---|
| Provider adapter `adapter.mjs` | `normalizeExternalLead` trims text and lowercases email; requires a submission ID and at least one contact channel | Does not validate phone length/format or email syntax |
| Provider writer `repository.mjs::acceptLead` | Composed by `server.mjs` through `createLeadRepository(pool)` | Phone/email keys are locked in sorted order. One matching key silently reuses the matched contact and fills empty fields; differing name/phone/email values are copied into `key_leads.raw_metadata.contactConflicts`. If phone matches A and email matches B, returns a non-retryable identity conflict; no durable review case is written |
| Manager manual writer `manual-lead-repository.mjs::createLead` | Composed by `first-slice-crm-runtime.mjs` | Uses the same RU 7/8 phone transform and trim/lowercase email transform, but adds a 5–20 digit phone guard and basic email-shape regex. Any phone or email match returns 409 before contact/lead/audit inserts; no durable review case is written |
| Canonical schema | `001_init.sql` plus active migration `007_phone_key_ru_normalization.sql` | One phone/email column per contact; global unique phone-key and lower(email) indexes remain. Shared family identifiers cannot be represented across contacts |
| First-slice reads | `lead-scope-repository.mjs`, `contact-scope-repository.mjs` | Agent lead/contact projections read `key_contacts` directly. Manager lead list/detail omit contact PII. No identity-review queue/read model is mounted |

### Verified normalization and validation boundary

- Both active writers normalize phone by retaining ASCII digits and removing the first digit only when the result is exactly 11 digits and begins with `7` or `8`. This is the current RU-oriented key transform, not an international phone validator and not owner-approved country/extension policy.
- Both active writers trim and lowercase email before lookup. The database email unique index is `lower(email)` without `trim`; therefore legacy values with surrounding whitespace are not equivalent under the application lookup and database uniqueness rules.
- Provider ingress accepts nonempty malformed phone/email strings at its adapter boundary. Manual intake rejects phone values outside 5–20 normalized digits and applies a basic email regex. These are current implementation differences, not a recommended final validation policy.
- Provider conflict metadata can contain raw existing/submitted name, phone and email values. Manual creation audit metadata currently records identifiers and bounded business fields, not those raw identity values.
- The read-only migration-007 preflight emits proposed phone keys, contact IDs, names and raw phone values. It is PII-bearing and was not executed in this characterization.

### Test coverage on current main

- `tests/repository.test.mjs` previously characterized provider phone-only reuse and PII-bearing `contactConflicts`; this checkpoint adds characterization for email-only reuse and phone-to-A/email-to-B conflict without a durable review candidate.
- `tests/manual-lead-repository.test.mjs` previously covered phone-match rejection, idempotency and basic validation; this checkpoint adds email-only and cross-contact rejection plus explicit phone/email validation cases.
- `tests/adapter.test.mjs` now records that provider normalization trims/lowercases email but does not validate phone/email syntax.
- These tests document existing behavior only. They do not endorse silent provider attachment, the current validation split, or the absence of a review case as acceptable policy.

### PR #219 branch evidence is not current-main implementation

The following artifacts and the associated focused PostgreSQL/browser evidence belong to the separate PR #219 candidate branch, not the current main runtime: `contact-identity-intake.mjs`, `contact-identity-legacy-preflight.mjs`, `026_contact_identity_review.sql`, canonical contact-point readers/writers and the branch's manager review pilot. Current main's migration manifest instead contains `026_lead_lifecycle_version.sql` and `027_employee_temporary_password_first_login.sql`; importing the donor's migration 026 would collide with the active main migration number. PR #219 remains a broad Draft donor and must not be merged or cherry-picked wholesale.

The earlier G405 statement that the active main writers/readers already use `key_contact_identity_roots` and `key_contact_identity_point_values` is therefore withdrawn. The PR #219 PostgreSQL 16 acceptance is candidate-branch evidence only; it does not prove current-main migration, runtime, BFF or UI integration.

### Source provenance

- Provider writer: `src/repository.mjs` blob `c512fb845d9ba6d7d9ba67f5a06d5c37389742bf`; adapter `src/adapter.mjs` blob `c200f84c7b9c43c468c487f22d5f1187560b9458`; server composition `src/server.mjs` blob `56a838595c6fca92a8432e9459db3c998ab4b101`.
- Manual writer/runtime: `src/manual-lead-repository.mjs` blob `b5538af87fc2a8c50d901fa1c3fca3f4de2ce596`; `src/first-slice-crm-runtime.mjs` blob `c86e4663618bb48519ed4fb0397c5236093d2d3e`.
- Read model: `src/lead-scope-repository.mjs` blob `a396e038a85c20ee549c83bf5db81d35b26e7552`; `src/contact-scope-repository.mjs` blob `f38cd2706bc135202a717a52a73814ac5be762f8`.
- Schema: `sql/migrations.manifest.json` blob `2861caf54ff5df953113908bfd73c6698835baec`; `sql/001_init.sql` blob `6df653ed637988a958fd6bd32c424352bd6d041a`; `sql/007_phone_key_ru_normalization.sql` blob `4e97d0fe500c69740d27df87de8567ea352ad379`; PII-bearing read-only preflight blob `1b92ab7f078fbe75673cef0708d151d96032c88f`.
- Baseline tests on `main`: provider `tests/repository.test.mjs` blob `6650c453dcc5b92d5c45fb72d78fbb92e005432f`; manual `tests/manual-lead-repository.test.mjs` blob `fb49ac7c3021ce2a6066fb6ede509655afa06d84`. Characterization branch blobs: `tests/adapter.test.mjs` `011a5273c2b69d705e46daabf27ffb150f0c04e2`; `tests/repository.test.mjs` `6e379c6a09d3c700df101255637c00a0c99f8682`; `tests/manual-lead-repository.test.mjs` `7b7b0f66f4e88c4fdb03cc5aa2c05eae14d69046`. These tests are authored but **NOT_RUN** pending automatic exact-head PR checks. This branch changes tests and this documentation only; no production source or schema is changed.

### Decision boundary and next action

Issue #33's no-silent-attachment/no-auto-merge/shared-identifier invariants remain owner-approved. The proposed `ru-v1`/`email-v1` policy, validation coverage, reviewer role/action, minimum PII and retention, and merge/unmerge scope remain **not owner-approved**. No contact schema, migration, index, production writer or route change is authorized by this checkpoint. Continue only after the owner confirms or revises those bounded policy decisions; then implement the integrated path on synthetic data and disposable PostgreSQL 16.

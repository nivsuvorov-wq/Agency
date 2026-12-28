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


## 16. G405 — active writer and migration contract matrix

This matrix is the source-backed characterization of current behavior. It records what the code does; it does not approve those behaviors as the final identity policy.

| Surface | Phone transform / validation | Email transform / validation | Persistence / consequence |
|---|---|---|---|
| SQL 001 | Generated `phone_key` strips every non-digit; unique partial index | Unique partial index on `lower(email)`, no trim | Legacy global uniqueness applies to raw phone digits and lowercased-but-untrimmed email |
| Migration 007 | Strips non-digits; removes leading 7/8 only for 11-digit values | Unchanged | Russian key normalization; fails closed if the new key collides; not format validation |
| Shared intake `contact-identity-intake.mjs` | `ru-v1` normalization; no country/format validation | `email-v1` trim + lowercase; no syntax validation | Writes canonical contact points and searches exact normalized keys |
| Provider writer `repository.mjs` | Uses shared transform; no 5–20 guard | Uses shared transform; no email-shape guard | New provisional contact and points; does not write legacy identity columns |
| Manual writer `manual-lead-repository.mjs` | Rejects normalized digit counts outside 5–20 | Rejects values not matching its basic email regex | Applies stricter pre-transaction intake guard, then uses shared transform |
| Migration 026 | Backfills `phone_key` as `ru-v1` | Backfills `lower(trim(email)` as `email-v1` | Creates per-contact identity points; preserves contact rows and relationships; does not merge |
| Legacy preflight | Reuses the shared phone transform | Reuses the shared email transform | Repeatable-read, read-only snapshot; counts, collision kind and opaque IDs only; `formatValidation: not_performed` |

### Source and test provenance

- Provider writer: `src/repository.mjs` blob `122339c864b6a6d74863073cc9274d85ab42f465`; characterization `tests/repository.test.mjs` blob `fe9e2367eea3b57fcd7ba42bcd04ba2fd560391b`.
- Manual writer: `src/manual-lead-repository.mjs` blob `863fefc862b0a926919299962454628369f49088`; characterization `tests/manual-lead-repository.test.mjs` blob `a8caf0300cd243ebd3d3e0e9ccca84c20ce19a27`.
- Shared transforms: `src/contact-identity-intake.mjs` blob `ef7fbadaa10bfe26d3b2ed3e504b7a7f468f7791`; tests `tests/contact-identity-intake.test.mjs` blob `fe3398bdd569815dfdc02824aac01ab45cdd6762`.
- Preflight: `src/contact-identity-legacy-preflight.mjs` blob `f51ad0cfe755389245376a26d499f2ee89d49b8e`; unit tests blob `1a21727b8b5d1cae06ae4400a9aea96fb608c965`.
- Schema/migrations: `001_init.sql` blob `6df653ed637988a958fd6bd32c424352bd6d041a`; `007_phone_key_ru_normalization.sql` blob `4e97d0fe500c69740d27df87de8567ea352ad379`; `026_contact_identity_review.sql` blob `ca2b976b647e7e2e0db2ab51f397ba3492c263c5`.
- Real PostgreSQL acceptance: `tests/postgres-acceptance.mjs` blob `698a08611f490092c57980ce1717eaf143b6a72a`. Exact code head `a700668f46748854ede7b950b81d49d52b7ff1c8`: focused PG16 acceptance passed on Node 22.23.4, 24 and 26; Fast Feedback, auth UI and compatibility audit passed. Broad Source Tree remained red for unrelated deferred/legacy contract families.

### Decision

There is no single canonical validator contract across current writers. Keep the divergence documented and tested. Do not silently impose the manual guard on provider ingress or relax the manual guard to match provider behavior. Do not mark normalized values valid. Owner approval is still required for phone country/default-region, extension and strictness rules, plus email syntax policy. Until then: no validator dependency, no cutover, no legacy-index retirement, no automatic merge. Issue #33 remains OPEN.


## 16. G405 — active first-slice reader projection proof

The active first-slice runtime composes `createLeadScopeRepository` and `createContactScopeRepository`. Both read phone/email through `key_contact_identity_roots` + `key_contact_identity_point_values`, so the agent's lead list/detail and scoped contact read project contact points rather than legacy `key_contacts.phone/email` columns. Active writers are the signed provider webhook (`createLeadRepository`) and manager manual intake (`createManualLeadRepository`); both use shared contact identity intake and keep legacy identity columns blank.

Added a PostgreSQL 16 end-to-end acceptance case for both writer paths: create lead, assign it to an agent, read through both active repositories, assert exact display phone/email and assert legacy columns remain blank. At code head `30660fc6554e5386af1ca7949f67f18dbfa693a4`, this proof passed on Node 22.23.4, 24 and 26; Fast Feedback and migration runner PG16 also passed.

The broad Source Tree remains red on all three Node versions due deferred deal-document, CRM catalogue/relation/page-layout and legacy Local Admin finance/object-view/record-loader/showing contract failures. Exact-head logs reviewed do not show identity projection failures. Dormant/unmounted `lead-relations-scope-repository`, `crm-record-scope-repository`/`crm-filter-group-sql`, `crm-global-search-repository` and `crm-record-command-repository::updateContactDetails` still reference legacy contact columns. They are not composed by the current first-slice runtime and must be adapted before future activation. Local Admin has no contact-detail BFF route/workspace; current agent UI receives contact fields in lead detail, manager projections omit contact PII.

This proves the active first-slice writer-to-reader path, not a global contacts cutover or a complete contacts workspace. Do not activate dormant readers, remove legacy indexes, enable auto-merge or claim owner-approved validation policy. PR #219 remains Draft; main unchanged; Issue #33 remains open.

### G405 current-main correction — 2026-12-27

The preceding G405 reader paragraph describes the candidate state recorded on the PR #219 branch, not the live `main` tree. Re-fetch against current `main` confirms:

- `server.mjs` composes provider ingress through `createLeadRepository(pool)`; `acceptLead` still reads/writes legacy `key_contacts.phone/email/phone_key` and retains the single-match auto-attach behavior.
- `first-slice-crm-runtime.mjs` composes `createManualLeadRepository(pool)`; manual intake independently reads/writes the same legacy columns and rejects any phone/email match with 409.
- Active `lead-scope-repository.mjs` and `contact-scope-repository.mjs` still read the legacy contact columns directly. Manager lead projections omit contact PII.
- Current main migration manifest is 001–027: migration 026 is `026_lead_lifecycle_version.sql`; 027 is employee temporary-password first-login. PR #219's `026_contact_identity_review.sql` is therefore a numbering collision on its stale base, not an available migration to copy.
- `crm-record-command-repository.updateContactDetails` remains dormant and has no active contact PATCH route.

This correction supersedes the G405 statement only where it implies those contact-point readers/writers are already on `main`. Candidate-branch PostgreSQL proof is not current-main acceptance. Issue #33 remains OPEN; candidate normalization/reviewer/merge policy remains NOT OWNER-APPROVED. No code, schema, migration, index, runtime or production data was changed.

## 17. Current-main integration correction — PR #252 merged (2026-12-28)

The G405 current-main correction above is historical and is superseded by the completed PR #252 integration. Re-fetch against current `main` `372472ef0c34475a6485a86434b72860bceb7c5e` confirms:

- PR #252 is MERGED at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`; exact tested application/test head `3c4ac921a63b717bb62b0ca9497ab73434039222` is an ancestor of the PR head, followed only by three documentation commits.
- Active provider writer `src/repository.mjs` and manager manual writer `src/manual-lead-repository.mjs` both import and use `contact-identity-intake.mjs`; each distinct submission creates its own provisional contact and lead, records every normalized collision candidate, preserves idempotent retry behavior, and does not silently attach or auto-merge.
- Active first-slice `lead-scope-repository.mjs` and `contact-scope-repository.mjs` project contact values through `key_contact_identity_roots` / `key_contact_identity_point_values`. `first-slice-crm-runtime.mjs` composes both readers and writers.
- Migration 028 is in the canonical 001–029 manifest. Legacy contact columns and global indexes remain; new writers leave legacy phone/email columns blank. Dormant/deferred readers still using legacy columns remain outside the mounted runtime.
- Event Core `crm-http.mjs` exposes manager-only review, merge and unmerge routes guarded by `contact.identity.review.agency`; Local Admin BFF `event-core-auth-proxy.mjs` allowlists those routes; `public/app.js` renders the manager review queue and merge history. The manager browser acceptance covers survivor selection, alias merge, preservation of original foreign keys, compensating unmerge, reopening the review case and PII-free append-only audit.
- Exact tested head `3c4ac921...`: workflow `52135741328` focused Event Core unit/contract + guarded PostgreSQL 16 acceptance + Local Admin BFF/UI tests PASS; workflow `52135741246` contact identity proof and PostgreSQL acceptance PASS; workflow `52135741289` scoped read-route and BFF/UI contracts PASS; workflow `52135741241` Local Admin auth proxy/UI tests PASS. Broad Source Tree workflow `52135741253` FAILED on legacy/deferred unit-contract and Local Admin PostgreSQL lanes; it is not a green release gate.
- Issue #33 is CLOSED for the owner-approved MVP scope. The 2026-12-27 owner decisions approve normalization, manager-only review/PII boundary, and explicit non-destructive merge/unmerge semantics. Contact-point validation, retention/legal erasure, provider-specific aliases, bulk consolidation, real-data preflight/cutover and deployment remain deferred or separately gated.

Do not rely on the older G405 paragraph or this pilot's earlier `PR #219 DRAFT / Issue #33 OPEN / main unchanged` checkpoints as current status. The canonical Release Control remains the sole active task/status source. No real-data migration, production deployment or legacy-index retirement is authorized.

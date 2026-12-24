# Semantic review of unassociated divergent branches — 2026-12-14

**Repository:** `nivsuvorov-wq/Agency`  
**Original review baseline:** `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`. Live branch membership and ancestry were refreshed against `main` `db47223f524e34612c92b463e750248a73507e18` on 2026-12-24; see the live branch reconciliation in `GIT_BRANCH_INVENTORY_2026-12-14.md`.  
**Scope:** 15 branches with commits not reachable from main and no current open-PR head/base association. This is a source-level comparison, not a runtime acceptance report.

## Executive result

The 15 branches are not all disposable. After the archive and identity-spike checks, they divide into:
- **Superseded by newer main source or a newer isolated spike:** 10 branches.
- **Historical/duplicate documentation:** 4 branches (two policy-draft refs and two identical catalogue-review refs).
- **Preserve for explicit follow-up:** 1 branch with a potentially useful finance UI variant that needs a dedicated comparison.

No branch was deleted, no code was merged, and no tests were run as part of this review. Live branch-ref reconciliation on 2026-12-24 confirms 233 refs and 17 currently unassociated non-backup refs: these 15 divergent branches plus two behind-only refs (`docs/reconcile-key-os-policy-implementation-2026-10-31` and `docs/record-http-acceptance-and-password-policy-review-2026-11-01`). Both behind-only tips have `ahead_by=0` against current main and are retained as historical pointers. The earlier count of four behind-only unassociated refs is stale; two previously listed refs are no longer live as unassociated refs. The workspace-foundation ref is a merged-PR head, not an unassociated ref, and the PR151 preservation ref is absent from the live branch list.

## Branch-by-branch disposition

| Branch | Unique contribution / comparison with main | Disposition |
|---|---|---|
| `chore/repair-event-core-server-lockfile` | Adds a one-off GitHub Actions workflow that regenerates the Event Core server lockfile and checksum manifest, committing back to its own branch with `contents: write`. Main now has a refreshed lockfile manifest and a source-tree CI workflow that verifies all three lockfiles; the old workflow's maintenance outcome is superseded. | **SUPERSEDED BY MAIN.** No need to merge a write-enabled repair workflow. Preserve branch history; no runtime feature is lost. |
| `docs/reconcile-key-os-policy-implementation-v2-2026-10-31` | Four policy/contract documents changed. Lead-assignment contract blob is identical to v3 branch; current main decision register contains later owner decisions and updated status. | **HISTORICAL.** Keep as provenance; do not merge draft policy text blindly. |
| `docs/reconcile-key-os-policy-implementation-v3-2026-10-31` | Contains the same lead-assignment contract as v2, plus a decision-register edit and old repository-status changes. Main decision register now labels earlier proposal as historical and records owner decisions. | **HISTORICAL / SUPERSEDED.** No new runtime behavior. Preserve history; no need to port old wording. |
| `feat/key-os-contact-identity-preflight-rebased-2026-11-01` | Source `legacy-preflight.mjs`, PostgreSQL acceptance test, and integration workflow are present in main; the source file SHA and PostgreSQL test/workflow SHAs match main exactly. Branch's test file is an older version than main. | **SUPERSEDED BY MAIN.** No unique implementation to port. Technical deletion candidate after owner approval. |
| `feature/key-os-developer-handoff-v1` | Adds developer document-handoff lifecycle step. The migration blob is already present in main under `sql/deferred/pr151/061_deal_developer_document_handoff.sql`; research doc exists in main; main repository and tests are newer revisions and include handoff states. | **SUPERSEDED / DEFERRED IN MAIN.** Feature is preserved in deferred PR151 source, not active migration. Do not activate or merge this old branch. |
| `feature/key-os-workflow-step-persistence-rebased` | Adds workflow step persistence migration 044 and an older repository implementation. Main has migration 044 under `sql/deferred/pr150/`, a newer repository implementation (52 KB vs 29 KB), and current workflow execution contracts/docs. | **SUPERSEDED / DEFERRED IN MAIN.** Do not port old repository. Workflow execution remains a separate/deferred capability, not a reason to expand first release. |
| `finance/cfo-cockpit-ui-v5-2026-11-01` | A standalone 263 KB CFO/RNP cockpit UI file absent from main. | **PRESERVE AS SEPARATE WORKSTREAM.** Not part of first buyer-lead/catalogue workflow. Do not merge into current CRM runtime. |
| `finance/cfo-movement-evidence-gate-2026-11-01` | Changes `cfoCockpitAdapters.mjs`, but main contains a newer version (8.8 KB vs 7.8 KB). | **SUPERSEDED BY MAIN.** No need to port this older adapter revision. |
| `fix/contact-identity-warning-no-auto-merge-2026-10-31` | Adds a dedicated `key_contact_identity_warnings` table. Main has since gained a more complete isolated `spikes/contact-identity-review/` proof: review cases, candidate rows, read-only preflight, injected normalizers, idempotent provider-submission handling and a migration/cutover plan. The old branch migration 010 conflicts with main's `010_task_assignment_version.sql`; its repository is also an older ingress implementation. | **SUPERSEDED BY THE NEWER ISOLATED SPIKE; NOT RUNTIME-ACCEPTED.** Preserve the spike and cutover plan. Do not port the old branch migration 010 or wire either proof into production ingress. Canonical ingress still uses the legacy contact schema and records conflict context; the spike is not a production cutover. |
| `fix/interaction-command-lead-owner-scope-2026-10-31` | Adds assigned-lead row locking and prevents agent interaction/task creation outside the actor's current lead assignment. Current main has the same ownership recheck under a lead row lock and trusted actor boundary; main implementation is newer. | **SUPERSEDED BY MAIN.** Do not replace current repository with branch code. |
| `integration/pr145-phase-a-a1-catalogue-2026-12-13` | Contains a static catalogue review document. | **PRESERVE AS UNVERIFIED HISTORY.** The review's source attribution is incorrect; see corrected copy below. |
| `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13` | Contains the exact same catalogue-review blob as the v1 branch (same Git SHA). | **DUPLICATE OF V1.** Keep one canonical historical copy; no second copy needed. |
| `ops/rebuild-normalized-archive-v1` | 31 commits ahead; 15 changed files including normalized release ZIP/checksum, older authz/CRM HTTP versions, CI changes, and a PostgreSQL session resolver spike. Main authz and session proof are newer. Binary ZIP inventory: 196 entries in each archive, identical path sets, no branch-only/main-only entries, and only four entries with different CRC/size (`authz.mjs`, `crm-http.mjs`, `authz.test.mjs`, `crm-http.test.mjs`). Branch lockfile checksum manifest agrees for the Event Core root lockfile but differs for server and Local Admin lockfiles from main. | **SUPERSEDED / TECHNICAL BRANCH-RETIREMENT CANDIDATE.** The branch archive adds no paths and the differing entries are older source/test snapshots; its lockfile checksum manifest is stale relative to main. Do not replace main archive or source. No content needs porting; retire the branch only after owner approval. |
| `spike/opaque-session-proof-v3` | Contains an older opaque-session proof and a dedicated test workflow. Main's resolver has since gained idle-expiry enforcement and CSRF token-hash loading; the branch resolver lacks these. Main's current source-tree CI already has a `session-resolver-spike` job with unit and PostgreSQL 16 acceptance for the same spike. | **SUPERSEDED BY MAIN.** Both implementation and workflow are replaced by the current main spike and CI job. Do not port either. |
| `spike/postgres-trusted-session-resolver` | Adds an older candidate-path PostgreSQL cookie resolver. Main has a newer standalone session proof and authz composition; main's proof includes idle timeout and CSRF hash loading. | **SUPERSEDED SECURITY SPIKE.** Preserve history; no direct port. |

## Important source correction: catalogue review

The historical file in the two `integration/pr145-phase-a-a1-catalogue*` branches claims to review PR #145 as a catalogue implementation. GitHub PR #145 is actually titled **“feat(crm-ui): add Twenty-inspired workspace views foundation”**, was merged, and is not the catalogue PR described in the document.

A corrected copy is preserved at:
`docs/audits/CATALOGUE_A1_STATIC_REVIEW_UNVERIFIED_2026-12-13.md`

The copy prominently warns that its PR attribution is wrong and its technical findings are unverified until the true source commits are identified. Do not use it to authorize migration or code changes.

## Additional verified facts

- Main already contains `spikes/contact-identity-review/src/legacy-preflight.mjs`; its SHA exactly matches the source file in the preflight branch.
- Main's PostgreSQL acceptance test and integration workflow also exactly match the preflight branch.
- Main contains the contact identity review spike schema and repository, including multiple candidate contacts and a read-only review-case model. It remains INTERNAL_ONLY and is not connected to the active ingress/runtime.
- The contact identity spike explicitly requires a single versioned normalization contract and a writer cutover plan; its test normalizer is not a production policy.
- Main contains the developer handoff migration blob in deferred PR151, not in the active migration root.
- Main contains workflow step migration 044 in deferred PR150; active migration manifest remains through 025.
- Main has `010_task_assignment_version.sql`; the contact identity branch's proposed migration 010 therefore cannot be applied under its current name.
- Main's standalone PostgreSQL session resolver is more complete than the older spike branches; neither spike branch authorizes production login/session lifecycle.

## Historical recommendations — not the active work order

> These recommendations were recorded during the branch review. They are not a current backlog and do not authorize implementation or branch deletion. Follow Release Control for task order.

1. Preserve the contact-identity review spike and cutover plan as the current design source; if resumed, reconcile its one-to-many identity model with the canonical schema and approve a single writer cutover. Do not port the old warning-table branch.
2. Keep the current main normalized archive; no unique paths from the old branch archive need to be ported.
3. Keep the CFO UI variant for a separate finance review; do not mix it into the CRM release. Compare its null/unknown handling with the current CFO app before deciding whether any behavior is missing.
4. Mark workflow persistence and developer handoff as deferred source capabilities; do not activate their migrations as part of the current first release.
5. Only after owner approval, remove branches proven superseded. No branch deletion was performed here.

## Additional details from preserved-branch review

- The lockfile repair workflow is restricted by an `if` guard to its own branch and pushes only to that branch, but requests repository `contents: write`; it should remain a one-off maintenance option, not be enabled broadly without review.
- The contact-identity warning migration removes unique phone/email indexes and creates `key_contact_identity_warnings`; this changes duplicate-contact policy. The branch repository inserts warnings transactionally and returns warning counts/types. The migration filename `010_*` collides with main's existing `010_task_assignment_version.sql`, and its assumptions predate the current migration ledger.
- The `ops/rebuild-normalized-archive-v1` ZIP is not byte-identical to main's release snapshot: branch blob SHA `82b291ae48967f53a4b2b934c050b07624432d22` (1,271,805 bytes), main blob SHA `b30f099ea1cc85fca99f00eaf9a4a97658b95201` (1,271,169 bytes). Its central directory was inspected: identical 196 paths and four older/different file entries; the branch lockfile checksum manifest is stale.

## Live membership correction — 2026-12-24

The 15 divergent branch dispositions below remain valid and were rechecked against current live branch heads. The two remaining non-backup unassociated refs are behind-only ancestors of current main and have no unique commits to port. See `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` for exact current counts, SHAs and Compare API behind values. No ref was deleted or changed.

## Verification boundary

- Compared all 15 branch heads against main and reviewed each changed-file list.
- Inspected ZIP central directories programmatically: both archives contain 196 entries, identical path sets, and four differing entry CRC/size records.
- Compared branch and main lockfile checksum manifests.
- Re-fetched key branch and main source files and compared blob SHAs/sizes.
- Confirmed PR #145's actual title/state via GitHub.
- No Node tests, PostgreSQL acceptance, browser/E2E, CI, or production checks were run.


## G190 — finance and workflow branch review (2026-12-25)

- The workflow-step migration 044 from the unlinked rebased donor is byte-identical to main's `sql/deferred/pr150/044_crm_workflow_execution_steps.sql`; the donor repository implementation is older than main (29,583 vs 52,044 bytes). Do not port.
- PR #151's workflow/action-effect migrations 045–061 are preserved under `sql/deferred/pr151/`; they remain outside the active manifest. PR #152's developer-handoff migration 061 is also preserved byte-identically in deferred PR151. Main's deal lifecycle repository and tests implement the handoff guard on new and legacy contract-preparation paths; the unlinked developer-handoff v1 donor is older.
- CFO Cockpit UI v5 remains a unique 263 KB file absent from main; preserve it as a separate finance workstream. Do not mix it into the CRM release.
- The CFO movement-evidence donor adapter is older than current main (7,802 vs 8,841 bytes); no port.
- PR #98 demo labels/archive proposal remains closed unmerged; its body explicitly preserves the archive JSX and directs work to the CFO rebuild spec/kernel. PR #81 minimum-deal/cash-register draft is superseded by merged #95.
- PR #150 and #152 are merged; #151 is closed unmerged but its head is an ancestor of main. All corresponding migration artifacts remain deferred, not active.


## G191 — architecture, documentation, spikes and backup verification (2026-12-25)

- The `architecture/canonical-data-model-and-ci` branch contains three unique architecture documents, all explicitly PROPOSAL / NOT APPROVED, plus an October 24 Local Admin audit. They are historical design inputs, not approved architecture. The `chore/key-os-repository-organization` branch is a separate README/archive/repository-status snapshot; no runtime source delta should be ported.
- The v2/v3 policy branches and the two PR145 catalogue-review branches are divergent documentation snapshots, not a linear sequence. The PR145 attribution is wrong; only the corrected copy marked UNVERIFIED should be referenced, and it cannot authorize implementation.
- The normalized archive branch is historical evidence: 196 ZIP paths, four differing entries vs main, stale checksum manifest. Its old authz/CRM files are superseded.
- The opaque-session and trusted-session resolver branches remain isolated spikes. Main's `spikes/postgres-session-resolver` proof is the more complete source; no production login/session lifecycle is authorized. SQL 010 remains outside the active migration manifest.
- All 22 backup refs (21 unique head SHAs) are ancestors of both main and #213, with 0 ahead / 0 changed files. Preserve every ref and both names in the duplicate-head pair.

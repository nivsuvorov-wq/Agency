# Semantic review of unassociated divergent branches — 2026-12-14

**Repository:** `nivsuvorov-wq/Agency`  
**Main baseline:** `f725d9b932b00126ba36fc9d2db1870830186aaf`  
**Scope:** 15 branches with commits not reachable from main and no current open-PR head/base association. This is a source-level comparison, not a runtime acceptance report.

## Executive result

The 15 branches are not all disposable. They divide into:
- **Already superseded by newer main source:** 7 branches.
- **Historical/duplicate documentation:** 4 branches (two policy-draft refs and two identical catalogue-review refs).
- **Preserve for explicit follow-up:** 4 branches because they contain isolated features, security/CI work, or an archive artifact not safe to discard.

No branch was deleted, no code was merged, and no tests were run as part of this review.

## Branch-by-branch disposition

| Branch | Unique contribution / comparison with main | Disposition |
|---|---|---|
| `chore/repair-event-core-server-lockfile` | Adds a dedicated GitHub Actions workflow that runs `npm install --package-lock-only` and commits the lockfile back to its own branch. No equivalent workflow exists in main. It requests `contents: write`. | **PRESERVE / REVIEW.** One-off maintenance automation, not runtime code. Do not merge without checking package-lock drift and narrowing/approving write permissions. |
| `docs/reconcile-key-os-policy-implementation-v2-2026-10-31` | Four policy/contract documents changed. Lead-assignment contract blob is identical to v3 branch; current main decision register contains later owner decisions and updated status. | **HISTORICAL.** Keep as provenance; do not merge draft policy text blindly. |
| `docs/reconcile-key-os-policy-implementation-v3-2026-10-31` | Contains the same lead-assignment contract as v2, plus a decision-register edit and old repository-status changes. Main decision register now labels earlier proposal as historical and records owner decisions. | **HISTORICAL / SUPERSEDED.** No new runtime behavior. Preserve history; no need to port old wording. |
| `feat/key-os-contact-identity-preflight-rebased-2026-11-01` | Source `legacy-preflight.mjs`, PostgreSQL acceptance test, and integration workflow are present in main; the source file SHA and PostgreSQL test/workflow SHAs match main exactly. Branch's test file is an older version than main. | **SUPERSEDED BY MAIN.** No unique implementation to port. Technical deletion candidate after owner approval. |
| `feature/key-os-developer-handoff-v1` | Adds developer document-handoff lifecycle step. The migration blob is already present in main under `sql/deferred/pr151/061_deal_developer_document_handoff.sql`; research doc exists in main; main repository and tests are newer revisions and include handoff states. | **SUPERSEDED / DEFERRED IN MAIN.** Feature is preserved in deferred PR151 source, not active migration. Do not activate or merge this old branch. |
| `feature/key-os-workflow-step-persistence-rebased` | Adds workflow step persistence migration 044 and an older repository implementation. Main has migration 044 under `sql/deferred/pr150/`, a newer repository implementation (52 KB vs 29 KB), and current workflow execution contracts/docs. | **SUPERSEDED / DEFERRED IN MAIN.** Do not port old repository. Workflow execution remains a separate/deferred capability, not a reason to expand first release. |
| `finance/cfo-cockpit-ui-v5-2026-11-01` | A standalone 263 KB CFO/RNP cockpit UI file absent from main. | **PRESERVE AS SEPARATE WORKSTREAM.** Not part of first buyer-lead/catalogue workflow. Do not merge into current CRM runtime. |
| `finance/cfo-movement-evidence-gate-2026-11-01` | Changes `cfoCockpitAdapters.mjs`, but main contains a newer version (8.8 KB vs 7.8 KB). | **SUPERSEDED BY MAIN.** No need to port this older adapter revision. |
| `fix/contact-identity-warning-no-auto-merge-2026-10-31` | Adds a dedicated `key_contact_identity_warnings` manual-review table and writes collision warnings rather than automatically merging contacts. Main currently records some conflict context and surfaces unique-key conflicts, but does not have this dedicated warning table/review aggregate. The branch migration also drops the unique phone/email indexes to allow separate inbound contact rows, then records matched contacts in an append-only warning table. This is a product/data-integrity choice, not a mechanical migration. Its proposed migration is named 010, while main already has `010_task_assignment_version.sql`; the numbering collides. | **PRESERVE — FEATURE GAP.** Potentially useful manual-review capability, but must be redesigned against current main schema, assigned a valid migration slot, and reviewed for concurrency/idempotency before any port. Never merge its migration 010 as-is. |
| `fix/interaction-command-lead-owner-scope-2026-10-31` | Adds assigned-lead row locking and prevents agent interaction/task creation outside the actor's current lead assignment. Current main has the same ownership recheck under a lead row lock and trusted actor boundary; main implementation is newer. | **SUPERSEDED BY MAIN.** Do not replace current repository with branch code. |
| `integration/pr145-phase-a-a1-catalogue-2026-12-13` | Contains a static catalogue review document. | **PRESERVE AS UNVERIFIED HISTORY.** The review's source attribution is incorrect; see corrected copy below. |
| `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13` | Contains the exact same catalogue-review blob as the v1 branch (same Git SHA). | **DUPLICATE OF V1.** Keep one canonical historical copy; no second copy needed. |
| `ops/rebuild-normalized-archive-v1` | 31 commits ahead; 15 changed files including normalized release ZIP/checksum, older authz/CRM HTTP versions, CI changes, and a PostgreSQL session resolver spike. Main authz is newer (6.7 KB vs 4.6 KB); main has a more complete session resolver spike with idle timeout and CSRF-hash loading. | **PRESERVE UNTIL ARCHIVE REVIEW.** Do not merge old source over main. Compare release ZIP provenance/checksum and CI changes separately before retiring branch. |
| `spike/opaque-session-proof-v3` | Contains an older opaque-session proof and a dedicated spike workflow. Main's resolver has since gained idle-expiry enforcement and CSRF token-hash loading; the branch resolver lacks these. | **IMPLEMENTATION SUPERSEDED; WORKFLOW REVIEW.** Do not replace main's stronger proof. The branch-only workflow may be reviewed separately if CI capacity and need justify it. It is absent from main; it is a test-only workflow for the isolated spike, not production authentication wiring. |
| `spike/postgres-trusted-session-resolver` | Adds an older candidate-path PostgreSQL cookie resolver. Main has a newer standalone session proof and authz composition; main's proof includes idle timeout and CSRF hash loading. | **SUPERSEDED SECURITY SPIKE.** Preserve history; no direct port. |

## Important source correction: catalogue review

The historical file in the two `integration/pr145-phase-a-a1-catalogue*` branches claims to review PR #145 as a catalogue implementation. GitHub PR #145 is actually titled **“feat(crm-ui): add Twenty-inspired workspace views foundation”**, was merged, and is not the catalogue PR described in the document.

A corrected copy is preserved at:
`docs/audits/CATALOGUE_A1_STATIC_REVIEW_UNVERIFIED_2026-12-13.md`

The copy prominently warns that its PR attribution is wrong and its technical findings are unverified until the true source commits are identified. Do not use it to authorize migration or code changes.

## Additional verified facts

- Main already contains `spikes/contact-identity-review/src/legacy-preflight.mjs`; its SHA exactly matches the source file in the preflight branch.
- Main's PostgreSQL acceptance test and integration workflow also exactly match the preflight branch.
- Main contains the developer handoff migration blob in deferred PR151, not in the active migration root.
- Main contains workflow step migration 044 in deferred PR150; active migration manifest remains through 025.
- Main has `010_task_assignment_version.sql`; the contact identity branch's proposed migration 010 therefore cannot be applied under its current name.
- Main's standalone PostgreSQL session resolver is more complete than the older spike branches; neither spike branch authorizes production login/session lifecycle.

## Recommended next actions

1. Preserve the contact-identity manual-review concept, but design a current-schema migration and repository contract as a separate scoped task.
2. Review the normalized archive ZIP and its checksum from `ops/rebuild-normalized-archive-v1`; do not overwrite current source.
3. Decide whether the lockfile repair workflow is still needed; prefer a narrow one-time maintenance action over a permanent write-enabled workflow.
4. Keep CFO cockpit separate until the core 10-person CRM workflow is accepted.
5. Mark workflow persistence and developer handoff as deferred source capabilities; do not activate their migrations as part of the current first release.
6. Only after owner approval, remove branches proven superseded. No branch deletion was performed here.

## Additional details from preserved-branch review

- The lockfile repair workflow is restricted by an `if` guard to its own branch and pushes only to that branch, but requests repository `contents: write`; it should remain a one-off maintenance option, not be enabled broadly without review.
- The contact-identity warning migration removes unique phone/email indexes and creates `key_contact_identity_warnings`; this changes duplicate-contact policy. The branch repository inserts warnings transactionally and returns warning counts/types. The migration filename `010_*` collides with main's existing `010_task_assignment_version.sql`, and its assumptions predate the current migration ledger.
- The `ops/rebuild-normalized-archive-v1` ZIP is not byte-identical to main's release snapshot: branch blob SHA `82b291ae48967f53a4b2b934c050b07624432d22` (1,271,805 bytes), main blob SHA `b30f099ea1cc85fca99f00eaf9a4a97658b95201` (1,271,169 bytes). Both the ZIP contents and SHA manifests must be compared before any branch retirement.

## Verification boundary

- Compared all 15 branch heads against main and reviewed each changed-file list.
- Re-fetched key branch and main source files and compared blob SHAs/sizes.
- Confirmed PR #145's actual title/state via GitHub.
- No Node tests, PostgreSQL acceptance, browser/E2E, CI, or production checks were run.

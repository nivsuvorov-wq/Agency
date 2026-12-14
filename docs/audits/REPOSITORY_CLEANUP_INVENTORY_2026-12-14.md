# KEY OS — Repository Stabilization Inventory

**Snapshot date:** 2026-12-14  
**Repository:** `nivsuvorov-wq/Agency`  
**Main snapshot:** `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`  
**Cleanup PR #188:** see live head SHA in GitHub (Draft; not merged)  
**Authority:** task order and exit criteria are in [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). This file is evidence/inventory only.

## 1. Current repository snapshot

| Item | Verified value |
|---|---:|
| Tracked files on main | 911 |
| `docs/` files | 242 |
| Canonical `candidate/` tree | 561 |
| Event Core subtree | 467 |
| Local Admin subtree | 74 |
| Event Core server source modules | 130 |
| Event Core server test files | 147 |
| Event Core SQL files | 102 |
| Local Admin test files | 20 |
| Archive files | 30 |
| Spike files | 36 |
| Internal release artifacts | 12 |
| Branch refs | 229 |
| PR records | 194 |
| Open PRs | 15 (all Draft) |
| Merged PRs | 133 |
| Closed without merge | 46 |

Counts are path-based Git tree counts. They do not imply that every file is active runtime code or that tests have passed.

## 2. Single source of task order

- `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` is the only active control.
- `README.md`, `AGENTS.md` and `docs/INDEX.md` point to it first.
- `docs/DEVELOPMENT_CONTROL.md` is absent from both current main and this candidate; no deletion was made. Release Control is the sole active control.
- The implementation catalog describes source presence/wiring only. The PR consolidation register dated 2026-12-13 is historical, not current.

## 3. Canonical files and safe retention

| Area | Disposition | Reason |
|---|---|---|
| `candidate/.../apps/event-core/server/` | KEEP — canonical | Event Core source, repositories, HTTP, authz, SQL and tests. The folder name is historical; do not delete the tree. |
| `candidate/.../apps/local-admin/` | KEEP — canonical | Local Admin UI and BFF. |
| `apps/cfo-cockpit/`, `src/finance/`, `tests/finance/` | KEEP — separate/unmounted work | Existing work is not the current buyer-to-commission runtime, but is not disposable. |
| `spikes/` | KEEP — research/provenance | Isolated experiments; classify individually, do not bulk-delete. |
| `archive/`, `releases/internal/` | KEEP — provenance | Historical packages and internal snapshots are not active runtime. |
| Tests and workflows | KEEP | Test presence is not a pass; workflows may be needed for later CI recovery. |
| Skills and archived source packages | KEEP unless exact duplicate is proven | Historical provenance and reusable source material. |

## 4. Four exact duplicate paths — removed in PR #188 candidate

All four were verified by exact Git blob SHA against a retained canonical path. All four paths are now removed from the PR #188 branch and remain present in current main until the PR is accepted and merged.

| Removed candidate path | Retained canonical path | Exact blob SHA |
|---|---|---|
| `archive/reference-materials/BUG_DIAGNOSTICS.zip` | `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip` | `b6bd5cf51b380029144f033d9b6a176dc1a43acb` |
| `src/object-capability-registry.mjs` | `candidate/.../server/src/object-capability-registry.mjs` | `ea0b5c77a172d3987ab3c5cfdbc6077037b3b36c` |
| `candidate/.../sql/deferred/pr151/024_buyer_matching.sql` | `candidate/.../server/sql/024_buyer_matching.sql` | `c6ac91a6ac0ca85110846e6faf9469545f0f96c5` |
| `candidate/.../sql/deferred/pr154/062_buyer_matching_v2_requirement_metadata.sql` | `candidate/.../server/sql/025_buyer_matching_v2_requirement_metadata.sql` | `4f374e1574bd84533d62a5744713ece39407598d` |

The canonical 024 and 025 paths remain in the active migration manifest. The archive CI-bootstrap lockfile copy is retained as historical provenance. No other ZIP/archive/test/skill/workflow deletion is justified by current evidence.



## 4A. Cleanup candidate tree after reconciliation

The refreshed PR #188 branch tree (not yet merged into main) contains 913 tracked files: 248 docs, 559 candidate files, 465 Event Core files, 74 Local Admin files, 100 Event Core SQL files, 4 root `src/` files, 29 archive files and 13 ZIP files. Compared with current main (911 files), the candidate adds six supporting documents and removes four exact duplicate paths. These counts describe the PR branch, not main.

## 5. Current open PR reconciliation

All 15 open PRs are Draft. Open means candidate work, not accepted functionality.

| PR | Base → head | Disposition |
|---:|---|---|
| #180 | `main` → `fix/sparse-migration-version-ledger` | Base of calendar/showing stack; keep. |
| #181 | #180 → `feat/calendar-showing-migrations-028-032` | Dependent migration/repository layer; do not merge independently. |
| #182 | #181 → `feat/calendar-showing-runtime-http` | Dependent Event Core HTTP layer. |
| #183 | #182 → `feat/calendar-showing-local-admin-bff` | Dependent BFF route layer. |
| #184 | #183 → `feat/calendar-showing-local-admin-ui` | Dependent Local Admin calendar UI. |
| #186 | #184 → `feat/shortlist-to-showing-handoff` | Shortlist-to-showing handoff; base for #187. |
| #187 | #186 → `feat/showing-feedback-runtime-http-ui` | Per-property showing feedback; parked source-only candidate. |
| #196 | `feat/showing-feedback-runtime-http-ui` (`5f0a11e79823`) → `integrate/showing-event-feedback-and-property-reactions-2026-12-14` (`22bb434f4048`) | Distinct event-level feedback + next-task slice. DIRTY; 12 ahead / 42 behind. Preserve; reconcile conflicts before review. |
| #188 | `main` (`bc3a40db8b45`) → `chore/repository-cleanup-governance-2026-12-14` (live PR head) | Repository cleanup; 18 changed paths: 6 docs added, 8 docs modified (including Release Control and archive index), 4 exact duplicates removed. Draft; mergeable clean at last check. |
| #189 | `chore/repository-cleanup-governance-2026-12-14` (`b6fffdcb2657`) → `docs/key-os-end-to-end-architecture-audit-2026-12-14` (`99a65796a0d0`) | Supporting architecture evidence only. 15 ahead / 7 behind the live #188 base; mergeable clean, but refresh after #188 is accepted. |
| #190 | `docs/key-os-end-to-end-architecture-audit-2026-12-14` (`99a65796a0d0`) → `docs/key-os-gate-a-acceptance-matrix-2026-12-14` (`b4824469e398`) | Supporting acceptance matrix only; 12 ahead / 0 behind #189. Not an independent task queue or authorization to run tests. |
| #192 | `main` (`bc3a40db8b45`) → `fix/buyer-matching-shortlist-inventory-eligibility-2026-12-14` (`3cf3d645c374`) | Consolidated Buyer Matching hardening from #191, #193, #194 and #195; 5 ahead / 0 behind; source/test authored, not run. |
| #201 | `feat/showing-feedback-runtime-http-ui` (`0a3f16b7266a`) → `prep/ap01-calendar-migration-029-2026-12-14` (`d9393691d186`) | Deferred calendar 029 candidate; base for #202. |
| #202 | `prep/ap01-calendar-migration-029-2026-12-14` (`d9393691d186`) → `prep/ap01-attachment-migration-028-2026-12-14` (`c6b5e37285a9`) | Deferred attachment 028 candidate; base for #204. |
| #204 | `prep/ap01-attachment-migration-028-2026-12-14` (`c6b5e37285a9`) → `fix/ap01-defer-calendar-chain-until-028-029-ready-2026-12-14` (`76bc3589a416`) | Final AP-01 reconciliation candidate; 62 ahead / 0 behind; includes #197 inventory-boundary fix and #198 sequence update. Keep all AP-01 files deferred. |

### Dependency rules

- Do not merge calendar/showing intermediate PRs #180–#187 independently before final migration disposition is settled.
- #201 → #202 → #204 is the attachment-first AP-01 chain: 028 attachments precedes 029 calendar. PR #204 keeps AP-01 candidates deferred and active manifest 001–025 unchanged.
- #196 is not a duplicate of per-property feedback: it adds event-level reaction and next-task capture. Its current branch is dirty and must be reconciled with #187.
- #192 is the single Buyer Matching hardening review surface. It includes changes formerly split across #191, #193, #194 and #195.
- #189/#190 are supporting documentation, not alternative Release Controls or active gate sequences.

## 6. Closed PRs explicitly superseded and preserved

| PR | Superseded by | Current disposition |
|---:|---|---|
| #185 | #187 / #196 integration path | Closed; event-level slice retained in #196 candidate. |
| #191 | #192 | Closed; PostgreSQL fixture and top-k assertions included in #192. |
| #193 | #192 | Closed; held-showing UI guidance included in #192. |
| #194 | #192 | Closed; cross-agent/unsupported-role tests included in #192. |
| #195 | #192 | Closed; V2 evidence presentation included in #192. |
| #197 | #204 | Closed; developer-inventory boundary fix and regression test included in #204. |
| #198 | #204 | Closed; AP-01 proposal updated with current deferred sequence in #204. |
| #199 | #204 | Closed; migration acceptance changes carried into #204. |
| #200 | #187/#204 | Closed; append-only manifest work retained in candidate stack. |
| #203 | #204 | Closed; filename-derived migration ID acceptance carried into #204. |

The 10 PR closures do not mean their branch refs were deleted. Their branch heads remain in the repository for provenance until separately reviewed.

## 7. Branches and deletion limits

- Current branch inventory: 229 refs; 22 backup refs; 19 branches without a current PR head/base association and outside the backup namespace.
- Existing semantic review covers the 15 unassociated divergent branches. The other four are behind-only/history refs; neither group is automatically disposable.
- 16 branch refs were added after the earlier 213-branch snapshot; all 16 correspond to PRs, so no new unassociated branch appeared.
- The GitHub connection used here supports branch listing and ref updates, but does not expose a branch-delete operation. No branch ref was deleted.
- Do not delete open PR heads, stacked PR bases, closed-unmerged PR heads or backup checkpoints without exact ancestry/content review and a supported deletion path.

## 8. Verification boundary

- Duplicate checks are Git blob SHA/tree comparisons; no application tests were run.
- No Node, PostgreSQL, browser, deployment or production operation was performed.
- GitHub Actions were not manually dispatched. No test pass is claimed.
- PR #192 and #204 source/test changes remain unexecuted. PR #196 remains dirty.
- Product remains `INTERNAL_ONLY / NOT RELEASE READY`.

**Current work order:** finish repository stabilization exactly as directed by Release Control. Do not use this inventory to start feature development.

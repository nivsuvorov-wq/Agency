> **CURRENT-STATE NOTICE (2026-12-14):** Исторический AP-00 snapshot до последней интеграции PR. Его SHA и main/donor классификация больше не описывают текущий main. Для текущего состояния использовать [каталог реализации main](../architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) и [manifest](../architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json).

# KEY OS — AP-00 baseline and provenance freeze

**Date:** 2026-12-13  
**Package:** AP-00 — Baseline and provenance freeze  
**Status:** STATIC SOURCE / GITHUB REFERENCE REVIEW COMPLETE; DATABASE AND RUNTIME STATE NOT VERIFIED  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED

## 1. Frozen repository baseline

| Item | Observed value |
|---|---|
| Repository | `nivsuvorov-wq/Agency` |
| Default branch | `main` |
| Exact main HEAD at freeze | `8b287a5b06002e3e1d3d249955182b2cf49341cc` |
| HEAD commit | `docs: align donor roadmap to canonical buyer acceptance plan` |
| HEAD confirmation | GitHub compare `main...8b287a5` returned `identical`, 0 ahead / 0 behind / 0 files |
| Repository visibility | Private |
| Working tree | Not observable through GitHub connector; no claim about local/unpushed changes |
| Deployment/runtime | Not queried; repository source is not proof of deployed revision |
| Database state | Not queried; no migration is claimed applied |
| CI / tests | Not run in this AP-00 review |

This SHA is the source baseline for subsequent file comparisons. Any new commit to `main` invalidates the freeze and requires a fresh AP-00 delta before acceptance.

## 2. Main-integrated source manifest

The following describes files and wiring actually fetched from `main`, not only PR descriptions.

| Capability | Main path / evidence | Main status | Runtime boundary |
|---|---|---|---|
| Event Core HTTP server | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/server.mjs` | Present; imports login runtime and `createFirstSliceCrmRuntime`; passes CRM handler to HTTP server | Internal candidate server; README says not deployed and not production-connected |
| CRM HTTP/repository | `.../src/crm-http.mjs`, `.../src/crm-repository.mjs` | Present through merged PR #163/#164 | CRM handler is composed into Event Core candidate runtime; actual HTTP/PostgreSQL acceptance is authored but not run |
| Lead assignment / scopes | `.../src/lead-assignment-repository.mjs`, `lead-scope-repository.mjs`, `task-scope-repository.mjs`, `contact-scope-repository.mjs` | Present in main candidate source; PR #163/#164 merge provenance | Do not infer accepted authorization or concurrency behavior without tests |
| Employee auth/session | `.../src/employee-login-runtime.mjs`, credential/session/authz modules | Present in main candidate source; PR #163/#164 merge provenance | Internal-only. MFA is deferred by owner for first slice; do not turn donor MFA flows into an acceptance prerequisite |
| CRM UI / Local Admin | `candidate/.../apps/local-admin/src/server.mjs` | Present, but default mode constructs `LocalJsonRepository`; configured Event Core auth proxy disables demo API routes | This file does not establish a full authenticated CRM API proxy from Local Admin to Event Core. Local JSON/demo mode is not canonical CRM persistence |
| CRM deals | `.../sql/011_crm_deals.sql`, `.../src/deal-repository.mjs` (described in candidate README) | Schema and internal create-command primitive present | README explicitly says no deal HTTP route, no lifecycle/read/list/cancellation routes. Not a complete booking/deal workflow |
| Finance persistence | `.../sql/012_finance_core.sql`, `.../src/finance-repository.mjs`, `.../src/finance-read-model.mjs` | Schema, command and read-model source present in candidate tree | README explicitly says finance repository/read model are not wired to `server.mjs`, HTTP route or UI |
| CFO calculation/UI | `src/finance/cfoCockpitKernel.mjs`, `src/finance/cfoCockpitAdapters.mjs`, `apps/cfo-cockpit/src/financeViewModel.mjs` | Present as a calculation/view-model surface | Not a live Event Core ledger integration or production accounting system |
| Developer catalogue | `real-estate-catalog-repository.mjs` | Not found in main candidate tree by the current direct-path audit | PR #168 is an open draft donor; not main-integrated |
| Buyer matching | `buyer-matching-repository.mjs`, v2 evaluator | Not found in main candidate tree by the current direct-path audit | Donor branch only; not main-integrated |
| Deal lifecycle / signed-contract milestone | `deal-lifecycle-repository.mjs` | Not found in main candidate tree by the current direct-path audit | Donor branch only; no main lifecycle command established |
| Showing ↔ multiple canonical units | `crm-calendar-event-repository.mjs`, migration 057 | Not found in main candidate tree by current direct-path audit | PR #151 donor only; not main-integrated |

**Correction to earlier traceability wording:** catalogue, Buyer Matching v2, deal lifecycle, showing/property-link extension and Finance Core must not be described as fully operational or accepted. Main contains a CRM/auth candidate runtime and some internal deal/finance persistence primitives, but the complete buyer-to-commission business path is not mounted or accepted.

## 3. Merged PR provenance

| PR | State / merge | Source paths | AP-00 interpretation |
|---|---|---|---|
| #163 | Closed, merged; merge commit `2ae9af9202454729c7fe17d299d456d93033dd69` | 53 changed paths, including Event Core auth/CRM, assignment and migrations 015–018 | Main-integrated candidate source. Not deployed; tests/HTTP/PostgreSQL acceptance remain separate |
| #164 | Closed, merged; merge commit `c01d2d46c0339437d46e44a5a0efdb644898a3cd` | 47 changed paths, including session store, manager lead scope, manual lead repo, MFA and Local Admin auth UI | Main-integrated candidate source. Does not prove a full Local Admin CRM API bridge; owner-deferred MFA remains deferred |
| #165 | Previously confirmed merged; exact money guard | Source change is not proof of end-to-end Finance Core runtime | Keep separate from finance ledger acceptance |
| #166/#167 | Previously confirmed merged; security/infrastructure checkpoint | Not buyer-domain feature integration | No impact on buyer catalogue/matching/showing/lifecycle gaps |

GitHub compare checks for PR #163 and #164 merge commits against current `main` returned `behind`, 0 ahead, 0 changed files. This confirms those merge commits are ancestors of the frozen main HEAD.

## 4. Open PR and donor branch provenance

| PR / branch | GitHub evidence at freeze | Divergence from main | Disposition |
|---|---|---:|---|
| PR #168 — `integration/pr145-phase-a-extraction-2026-12-13` | OPEN, DRAFT, base `main`, head `6f4e7ca89b3f8c6de9993a5ac072925e676ea818`, 43 commits, 14 changed files, mergeable=false | 43 ahead / 187 behind; compare status diverged | Bounded catalogue donor only; do not merge until migration collision and source diffs are resolved |
| PR #160 — `integration/mvp-code-2026-12-13` | OPEN, DRAFT, 336 commits, 87 changed files, mergeable=false | 336 ahead / 255 behind; compare status diverged | Cumulative integration candidate, not a clean merge base. Do not merge wholesale |
| PR #151 — `feature/key-os-workflow-steps-integrated` | OPEN, DRAFT, 2530 commits / 300 paths in current compare; based on PR #145 donor head | 2530 ahead / 297 behind; compare status diverged | Workflow/showing/signed-contract donor; not main-integrated and not a merge candidate |
| `feature/key-os-phase2-won-milestone-ui` | Identified by PR #145 extraction audit as evolved domain donor | Highly divergent; prior audit records 5,292 ahead / 70 behind at its review point | Use only as bounded source reference after fresh compare and file-level provenance; no wholesale merge |

The PR #168 body reports focused JavaScript harness assertions and syntax parsing passed, but explicitly states PostgreSQL acceptance, Node test suite, browser E2E, CI and deployment were not run. Those reported focused checks apply to its PR head only and are not main acceptance evidence.

PR #160 explicitly says it is a draft validation PR and must not be merged or deployed. Its body reports failed current CI attempts and unresolved recovery/operations gates.

PR #151 includes workflow execution/effect ledger, provider registry and many later migrations. It is not required for the first buyer workflow simply because it exists; generic workflow runtime remains frozen unless a specific accepted agency requirement proves it necessary.

## 5. Migration baseline and critical collision

### 5.1 Main migration sequence

The main candidate server README documents this internal disposable-database order:

1. `001_init.sql`
2. `003_crm_interactions_tasks.sql`
3. `004_responsible_user_fk.sql` — after manual preflight/reconciliation
4. `005_crm_audit_events.sql`
5. `006_audit_append_only.sql`
6. `007_phone_key_ru_normalization.sql` — after manual duplicate-phone preflight
7. `008_scope_list_order_indexes.sql`
8. `009_relational_integrity_constraints.sql` — after manual identifier preflight
9. `010_task_assignment_version.sql`
10. `011_crm_deals.sql`
11. `012_finance_core.sql`
12. `013_employee_sessions.sql`
13. `014_employee_credentials.sql`
14. `015_argon2_phc_parameter_order.sql`
15. `016_login_rate_limit_buckets.sql`
16. `017_lead_assignment.sql`
17. `018_employee_mfa_state.sql`
18. `019_employee_auth_challenges.sql`
19. `020_crm_history_integrity.sql` — after its own preflight

The README also describes `002_phone_key_normalization.sql` as a forward migration for an older schema state, not as an unconditional fresh-install step. Do not turn that prose into a wildcard or assume all numeric filenames are safe to apply.

Main has `020_crm_history_integrity.sql` (blob SHA `108b6a9093484faa57f4425def04396ae3b82da6`). The README says it binds task-assignment history and protects lead→interaction/task history; it is not an archive lifecycle.

The current main path does **not** contain the `sql/MIGRATION_REGISTRY.md` added by PR #168. Main currently relies on its README-described sequence and preflight instructions. An explicit, versioned registry with dependency metadata is still a gap.

### 5.2 Blocking collision in PR #168

PR #168 adds `020_real_estate_catalog.sql` and a new `MIGRATION_REGISTRY.md` whose ordered list ends with migration 020 = `020_real_estate_catalog.sql`. That registry omits main's already-existing `020_crm_history_integrity.sql`.

This is a **hard migration identity collision**, not a cosmetic filename conflict:
- Main already assigns numeric prefix 020 to CRM history integrity.
- PR #168 assigns the same prefix 020 to the real-estate catalogue.
- PR #168's registry does not include the existing main 020 history migration.
- PR #168 is based on an older main SHA and its compare is diverged.

Therefore AP-01 must not apply the PR #168 registry or catalogue migration as written. Before any catalogue import, produce a reviewed global migration registry covering all main migrations and all chosen donor migrations, assign unique immutable identities, express explicit dependencies, and preserve the main history migration. Do not silently rename/renumber a migration without checking applied history and checksums.

### 5.3 Donor migration dependencies

- PR #168 catalogue migration 020 depends on `key_users`, `key_audit_events` and append-only audit controls from the existing chain.
- PR #151 showing/deal donor migrations 054–060 and 057 assume catalogue/property and calendar foundations from PR #145.
- Buyer Matching v2 donor migrations include 062+ and depend on catalogue/requirements structures.
- Signed-contract refinements include later migrations 067–073; they must be reconciled as a single lifecycle chain, not selected by filename alone.
- Direct filename inventory of PR #145 finds four duplicate-prefix groups: `020_background_job_queue.sql` / `020_object_field_metadata.sql`; `021_custom_field_values.sql` / `021_job_scheduler.sql`; `022_crm_saved_views.sql` / `022_object_relation_metadata.sql`; and `023_real_estate_catalog.sql` / `023_record_relations.sql`.
- The evolved `feature/key-os-phase2-won-milestone-ui` branch adds further collisions: `030_finance_audit_completeness.sql` / `030_notification_receipts.sql` and `061_deal_developer_document_handoff.sql` / `061_finance_accounts_transfers.sql`. Latest compare: 5,292 ahead / 304 behind current main. PR #145 latest compare: 1,836 ahead / 304 behind.
- No wildcard or numeric-prefix discovery is allowed.

No migration was applied during AP-00.

## 6. Canonical source and runtime boundary

- Event Core candidate server is the intended canonical CRM write boundary. Its main source imports the CRM runtime and mounts the CRM handler.
- Local Admin's main server defaults to `LocalJsonRepository` when Event Core proxy configuration is absent. When the auth proxy is configured, its demo API routes are disabled; the fetched server does not establish that all CRM API calls are proxied to Event Core. Therefore Local Admin cannot yet be accepted as a fully integrated authenticated CRM workspace on this source evidence alone.
- Deal create repository is present as a bounded internal primitive, but the README explicitly says deal HTTP route, read/list, lifecycle and cancellation routes are not implemented/mounted.
- Finance repository and read model source are present, but README explicitly says they are not wired to `server.mjs`, HTTP routes or UI. The CFO kernel/view-model is a separate calculation surface and is not the canonical persisted finance ledger.
- The Event Core README states the candidate is not deployed, must not receive real client data and requires disposable PostgreSQL acceptance before production use.

## 7. AP-00 findings and exit decision

| AP-00 criterion | Result | Evidence / blocker |
|---|---|---|
| Exact main HEAD frozen | **PASS — static** | `8b287a5...`; compare identical |
| PR/branch provenance | **PASS — selected refs** | #163/#164 ancestry confirmed; #168/#160/#151 compared and classified |
| Main vs donor file presence | **PASS — reviewed scope** | Catalogue/matching/lifecycle/showing files absent from main; #168/#151 donor refs identified |
| Migration order inventory | **PARTIAL** | README order captured; explicit main migration registry absent |
| Migration ID uniqueness across chosen donor import | **FAIL / BLOCKER** | Main 020 history integrity conflicts with PR #168 020 catalogue; donor registry omits main 020 |
| Fresh-install / upgrade execution | **NOT RUN** | No disposable PostgreSQL execution in AP-00 |
| Runtime/deployment revision confirmation | **NOT RUN** | No live runtime query or deployment inspection |
| Working tree / unpushed changes | **UNKNOWN** | GitHub connector exposes remote refs only |

**AP-00 disposition: SOURCE BASELINE FROZEN; MIGRATION REGISTRY NOT SAFE; AP-01 BLOCKED.**

The next permitted work is documentation/source reconciliation only: build a unique migration identity and dependency proposal, then request approval before changing any migration or source file. Do not begin AP-01 against the PR #168 registry as currently written.

## 8. Required corrections to downstream status documents

1. Buyer-to-commission traceability matrix: catalogue, matching, lifecycle and showing/property linkage must be marked donor-only/missing from main. Finance persistence is source-present but not mounted/operational.
2. Acceptance execution plan: AP-00 is completed as a static baseline freeze; AP-01 remains blocked by migration 020 collision and missing main registry. AP-01 must include a registry reconciliation gate before any disposable DB run.
3. Phase A readiness audit and repository status: reflect that main has CRM/auth candidate source but Local Admin CRM API bridge and full buyer-to-commission runtime are not proven; no tests/DB/browser/deployment acceptance claimed.

**No code, schema, migration, API, UI, permission, finance calculation or production configuration was changed by AP-00.**  
**Release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.**


## Current-main reconciliation — 2026-12-24

This AP-00 document remains a historical freeze of the 2026-12-13 baseline. Its private-visibility, missing-catalogue and PR-donor statements describe that frozen state only and must not be used as current-main facts.

- PR #160 and PR #168 are now CLOSED / MERGED into main through octopus merge b6681b8cfafb1d1744c2ad120d2dc7727b3cf848. Current main is a descendant of that merge. Their branch refs remain present as merged-head provenance; no deletion was performed.
- Current main contains employee authentication, first-slice CRM runtime/HTTP, real-estate catalogue repository/routes, buyer-matching integration and Local Admin catalogue/buyer-matching UI/proxy paths.
- The catalogue migration is canonicalized as 023_real_estate_catalog.sql; 020_crm_history_integrity.sql remains the CRM history migration. PR #168's conflicting 020_real_estate_catalog.sql and standalone MIGRATION_REGISTRY.md are not current-main files.
- Current main contains migrations.manifest.json (001–025), src/migration-runner.mjs, npm run migrate, migration-runner unit tests and a PostgreSQL 16 acceptance script. These are source artifacts; no migration or acceptance script was run.
- Local Admin still defaults to LocalJsonRepository when Event Core proxy configuration is absent. Configured proxy mode is an opt-in internal integration, not evidence of deployment.
- No Node tests, PostgreSQL acceptance, browser/E2E, GitHub Actions, production runtime, database or deployment was accessed. Product status remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
- Use current main implementation catalog, source manifest, PR consolidation register and §3C Release Control for present-state decisions. Preserve the baseline tables above as historical provenance; do not rewrite them as if these capabilities existed on 2026-12-13.

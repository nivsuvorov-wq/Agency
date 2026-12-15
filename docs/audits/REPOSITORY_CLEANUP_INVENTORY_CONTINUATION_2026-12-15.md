# Repository cleanup inventory continuation — 2026-12-15

**Parent register:** `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`
**Scope:** continuation of §3C / chronological main-reachable commit inventory.
**Control:** `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md`
**Boundary:** documentation/provenance only. No tests, Actions, runtime, browser, PostgreSQL, migrations or deployment were run.

### 13.1BH — challenge identity/rate-limit hardening and audit evidence

**Scope:** ten consecutive main-reachable commits after §13.1BG, PR #139 commits 39–48. All ten have one parent and exact membership in merged PR #139.

| # | Commit | Parent | Purpose / disposition |
|---:|---|---|---|
| 1 | `bce0f62db540cca802c5bf691903590ecdfcf088` | `d69c3007e4692c21f138a3f0710e5b42a9a9f738` | Adds null MFA state to baseline login test fixture. KEEP; current tests retain explicit MFA-state fixtures. |
| 2 | `636ea80c298e8188c5a4a00a37b93eae8d214977` | `bce0f62db540cca802c5bf691903590ecdfcf088` | Documents mandatory manager/admin MFA. HISTORICAL / SUPERSEDED by owner decision to defer MFA for every first-slice role. |
| 3 | `8a50c51957b1b3726d02b342aca1050364d25420` | `636ea80c298e8188c5a4a00a37b93eae8d214977` | Rate-limits by canonical username. KEEP as deferred MFA source; current MFA login service uses `challenge.username`. |
| 4 | `f59aa45f5c2b0f4cdbfc03042dce54a6d5403789` | `8a50c51957b1b3726d02b342aca1050364d25420` | Invalidates prior unconsumed challenge on replacement. KEEP as deferred source; current challenge repository retains it. |
| 5 | `788d3b51cf6f272e1d079ed2ba49dc2277f77f68` | `f59aa45f5c2b0f4cdbfc03042dce54a6d5403789` | Requires canonical username on challenge. KEEP as deferred source. |
| 6 | `78fd7c8f0acfc55d824bb9516db7f5ea5d83c878` | `788d3b51cf6f272e1d079ed2ba49dc2277f77f68` | Tests username-keyed MFA rate limiting. KEEP as deferred test source; not run. |
| 7 | `93983c68820c5200fa4701b5947a4619499a118c` | `78fd7c8f0acfc55d824bb9516db7f5ea5d83c878` | Tests enrolled manager receiving TOTP challenge. HISTORICAL / SUPERSEDED by normal-session owner policy. |
| 8 | `7d031ebfc1803a6110ab0c63e419e37064741bf9` | `93983c68820c5200fa4701b5947a4619499a118c` | Adds PostgreSQL challenge replacement/failure/replay assertions. KEEP as deferred acceptance source; not run. |
| 9 | `28aa122c5394da6f730343d6175a77792cb2f266` | `7d031ebfc1803a6110ab0c63e419e37064741bf9` | Fixes TOTP counter SQL parameter binding. KEEP; current repository uses corrected `$1/$2/$3`. |
| 10 | `937309293fcc7a8199ed9f88a6f82961a715e449` | `28aa122c5394da6f730343d6175a77792cb2f266` | Adds challenge audit trigger. KEEP; current migration 019 has corrected `$function$` quoting. Not production-applied. |

**PR reconciliation:** all ten are exact members 39–48 of merged PR #139. Merge SHA `a31de82a2850a685c7782f0cf7bbc6493db2c546` is a two-parent ancestor of main.

**Batch result:** 10/10 classified. Eight KEEP as deferred source/acceptance history; the mandatory-MFA guide and enrolled-manager challenge test are HISTORICAL / SUPERSEDED. No tests, Actions, runtime, browser, PostgreSQL, migrations or deployment were run.

**Next chronological SHA:** `eafb79c3b5089b07f7f92100e94b4df2b7212f80`.

---

### 13.1BI — challenge audit integrity and explicit attempt-limit policy

**Scope:** ten consecutive main-reachable commits after §13.1BH, PR #139 commits 49–58. All ten have one parent and exact membership in merged PR #139.

| # | Commit | Parent | Purpose / disposition |
|---:|---|---|---|
| 1 | `eafb79c3b5089b07f7f92100e94b4df2b7212f80` | `937309293fcc7a8199ed9f88a6f82961a715e449` | Adds PostgreSQL assertions for challenge audit events. KEEP as deferred acceptance source; not run. |
| 2 | `b54622c36b3ba37d7548706680d1b53ba71455b2` | `eafb79c3b5089b07f7f92100e94b4df2b7212f80` | Tightens challenge transition trigger. KEEP; current migration 019 retains the strict predicate. |
| 3 | `026a3561b7a673e0fb5a93978975bc2123b7226d` | `b54622c36b3ba37d7548706680d1b53ba71455b2` | Fixes PL/pgSQL audit trigger dollar quoting to `$function$`. KEEP; current migration uses it. |
| 4 | `4c3950299f96742b26103e55fbcd369858ff4d96` | `026a3561b7a673e0fb5a93978975bc2123b7226d` | Requires explicit `maxFailedAttempts`, temporarily upper bound 10. KEEP IN PART; current repository requires explicit value but caps at 5. |
| 5 | `ae344d1712857a2dd37fd5747125e9fcf455fc20` | `4c3950299f96742b26103e55fbcd369858ff4d96` | Adds MFA attempt-limit environment setting. HISTORICAL / SUPERSEDED; active runtime config has no MFA settings. |
| 6 | `02493fa64ad69764afaeddaffaaf09ae982ed0f4` | `ae344d1712857a2dd37fd5747125e9fcf455fc20` | Injects attempt limit into runtime challenge repository. HISTORICAL / SUPERSEDED; active runtime does not instantiate it. |
| 7 | `a44c9642e02442f6366452e3b1b3222057cd23e8` | `02493fa64ad69764afaeddaffaaf09ae982ed0f4` | Adds attempt limit to config tests. HISTORICAL / SUPERSEDED; current config tests omit MFA settings. |
| 8 | `633b8a79a3b16497ae6bbceddc7bf6978a17e5b4` | `a44c9642e02442f6366452e3b1b3222057cd23e8` | Supplies attempt limit to runtime acceptance fixture. HISTORICAL / SUPERSEDED; current acceptance asserts `mfa_deferred`. |
| 9 | `d476a1456a3aebba716fc4326286eafa4c585694` | `633b8a79a3b16497ae6bbceddc7bf6978a17e5b4` | Supplies explicit `maxFailedAttempts: 5` to PostgreSQL acceptance. KEEP; current helper uses 5. Not run. |
| 10 | `19c98a7978a81465742fdff89503c5cad1d59d1a` | `d476a1456a3aebba716fc4326286eafa4c585694` | Documents MFA challenge-attempt setting. HISTORICAL / SUPERSEDED by owner decision to defer MFA. |

**PR reconciliation:** all ten are exact members 49–58 of merged PR #139. Its two-parent merge SHA `a31de82a2850a685c7782f0cf7bbc6493db2c546` is an ancestor of main.

**Batch result:** 10/10 classified. Audit/transition/SQL corrections and explicit attempt-limit contract are KEEP as deferred evidence; runtime wiring/configuration and mandatory-MFA documentation are HISTORICAL / SUPERSEDED. Migration 019 is not production-applied. No tests, Actions, runtime, browser, PostgreSQL, migrations or deployment were run.

**Next chronological SHA:** `cb512987c196b33eb44efa285c17953f7020a53f`.

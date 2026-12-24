# KEY OS — Local Admin ↔ Event Core integration and BFF audit

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATIC SOURCE TRACE / PARTIAL CONTRACT MATCH. No runtime acceptance performed.  
**Product status:** `INTERNAL_ONLY`.

## 1. Corrected architecture finding

The earlier statement that Local Admin has no Event Core integration and that Event Core CRM routes are unmounted is stale for the current active branch.

Current source contains an explicit optional integration path:

- Local Admin `src/server.mjs` creates `createEventCoreAuthProxy` only when both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` are configured.
- When the proxy is active, Local Admin does not initialize `LocalJsonRepository`; demo API routes return `404 demo_api_disabled`.
- Local Admin routes approved `/api/auth/*` and `/api/crm/*` calls through the BFF proxy.
- Event Core `server/src/server.mjs` composes employee login runtime and first-slice CRM runtime, then passes `crmRuntime.handleCrmRequest` to `createKeyHttpServer({ crmHandler })`.
- Event Core `http-server.mjs` dispatches `/api/crm/*` to that handler.

Therefore the correct architecture is **two mutually exclusive Local Admin modes**:
1. `LOCAL_DEMO_ONLY`: local JSON adapter, synthetic data, no employee authentication.
2. `EVENT_CORE_AUTH`: Local Admin is a browser/UI + same-origin BFF; Event Core owns employee authentication, CRM authorization, repositories and PostgreSQL persistence.

This proves source wiring exists. It does not prove that the configured processes, database, migrations, secrets, browser cookie behavior or end-to-end flows work.

## 2. Source evidence snapshot

| Layer | File | Source SHA | Finding |
|---|---|---|---|
| Local Admin process selection | `apps/local-admin/src/server.mjs` | `d9aa625530be4b99374623a8646227ffaf935a62` | Requires both Event Core env vars together; otherwise initializes Local JSON repository |
| Local Admin BFF | `apps/local-admin/src/event-core-auth-proxy.mjs` | `00e69b68d811fb84f73c10e2ab1357f09357e111` | Explicit auth + CRM route/method/query allowlist; cookie/CSRF forwarding |
| Browser CRM client | `apps/local-admin/public/app.js` | `8ca61339c6191f00d9f8b06a0220d2b6efcf5f20` | Same-origin `crmRequest`, credentials included, CSRF added to non-GET |
| Browser authentication | `apps/local-admin/public/auth-ui.js` | `3bee565c0e59b57274c1527d8b72fc87afc99355` | Login + MFA enrollment/verification; CSRF kept in memory |
| Event Core entrypoint | `apps/event-core/server/src/server.mjs` | `32da2942f9be10fb3116d4df8c891ca935b1e4b8` | Composes auth + CRM runtimes and mounts CRM handler |
| Event Core HTTP transport | `apps/event-core/server/src/http-server.mjs` | `80e2128bd6c7d41a4f5137c27ae7aa783d4afe0a` | Dispatches `/api/crm/*` to mounted handler |
| Event Core auth composition | `apps/event-core/server/src/employee-login-runtime.mjs` | `31d628b2673ee9f927bbcf59ad16c1579151b853` | Principal resolver, action authorizer, session mutation verifier and auth handlers |
| BFF tests | `apps/local-admin/tests/event-core-auth-proxy.test.mjs` | `79fbbef4d20978dffa6632cdf3696e1f5b848fc4` | Tests authored for selected allowlist, cookie, CSRF, query, method, redirects, attachments, finance and analytics |

All paths above are relative to `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`.

## 3. BFF security boundary traced

- Upstream URL must be loopback HTTP(S); credentials, query, hash and non-root paths are rejected.
- Event Core Origin must be an exact HTTPS origin.
- Local Admin is loopback-only and validates browser Host/Origin.
- BFF replaces the browser Origin with configured `KEY_EVENT_CORE_ORIGIN`; it does not forward arbitrary Origin values.
- CRM requests require a session cookie; mutations additionally require a 43-character CSRF token.
- Cookie and CSRF are forwarded to Event Core; BFF does not persist them.
- Unknown CRM routes, methods and query parameters are rejected before upstream forwarding.
- Redirects are manual (not followed); upstream JSON response is size-limited.
- BFF request body limit is 16 KiB for CRM; proxy defaults to 16 KiB request and 256 KiB response, with a 10-second timeout.
- Authentication routes are separately allowlisted: login, MFA enrollment start/confirm and MFA verify.
- Session cookie Set-Cookie is passed back to the browser. Browser CRM fetch uses same-origin credentials.
- CSRF token is held in page memory, not localStorage/sessionStorage.
- Attachment binary PUT is made directly to the returned presigned object-storage URL with `credentials: omit`; Event Core receives intent and completion calls.

## 4. UI-to-BFF route-family parity

Static inspection of the UI's `crmRequest` call sites found use of these route families, all represented by one or more explicit patterns in the BFF allowlist:

| UI feature family | BFF allowlist coverage | Static result |
|---|---|---|
| Current user, agents, leads, assignment, details, timeline, interactions | `/me`, `/agents`, lead root and scoped lead subroutes | MATCHED at route-family level |
| Buyer matching and shortlist | lead buyer-matching, suggestions and shortlist patterns | MATCHED |
| Contacts and contact-to-leads | contacts search and contact leads pattern | MATCHED |
| Tasks and status | tasks root/detail/status | MATCHED |
| Generic record pages, columns, details, relations | records object list/detail/columns/details/relations patterns | MATCHED |
| Metadata, custom fields, page layouts, widgets | metadata object/field/values/page-layout/widget patterns | MATCHED |
| Saved views | GET/POST/PATCH/PUT/DELETE with method-specific query allowlists | MATCHED |
| Catalogue | developers/projects/properties list and ID detail patterns | MATCHED |
| Calendar, attendance, responses, feedback, recontact tasks | calendar and event subroute patterns | MATCHED |
| Deals and lifecycle | lead deal creation and deal lifecycle patterns | MATCHED |
| Attachments | list, upload intent, complete, download, review queue/review/delete | MATCHED |
| Finance and payments | finance overview, deals, expenses, payments, compensation, commission bases, movements and reconciliation | MATCHED |
| KPI, operations, analytics, marketing | explicit read/write patterns | MATCHED |
| Notifications and automation | explicit notification/workflow/policy/preview/run patterns | MATCHED |

**Important limitation:** this is a route-family comparison, not a fully enumerated 1:1 matrix of every UI call expression against every Event Core handler branch. Dynamic path construction, exact HTTP method per call, query key/value constraints, request body schema, response projection and UI error handling still require exhaustive tracing. Do not treat `MATCHED` as runtime compatibility.

The proxy source contains 81 CRM route pattern entries. The test file contains focused representative tests, not evidence that all 81 patterns and all UI callers passed.

## 5. Confirmed gaps and risks

| ID | Gap | Priority | Required action |
|---|---|---|---|
| BFF-01 | No logout route is exposed by the Local Admin auth UI, BFF allowlist or Event Core HTTP auth handlers, although session store exposes `revokeCurrentSession` | P0 security/UX | Add an authenticated logout command that revokes the current session, emits an expired host-only cookie and clears in-memory CSRF; add negative and replay tests |
| BFF-02 | No session restoration/CSRF rehydration endpoint is exposed; after refresh the cookie may remain but the in-memory CSRF token is lost and the UI presents login again | P1 UX/security | Decide on safe session bootstrap/rotation contract; do not expose raw session token |
| BFF-03 | Current allowlist/UI comparison is route-family level; exact method/query/body/response matrix is incomplete | P0 integration | Enumerate every UI caller and pair with proxy rule + Event Core handler + repository + test |
| BFF-04 | BFF and proxy request body caps are 16 KiB; some metadata/page-layout/custom-field payloads may exceed this as the UI grows | P1 robustness | Measure maximum intended payloads and align limits with explicit schemas |
| BFF-05 | Response cap is 256 KiB; large record pages, attachment lists or reports may exceed it | P1 robustness | Measure realistic bounded responses and define pagination/limits |
| BFF-06 | Runtime requires a matching exact configured HTTPS Origin, loopback Event Core URL, allowed-origin environment, PostgreSQL and secret configuration; no deployment/config acceptance evidence | P0 release gate | Add non-destructive configuration validation checklist and local acceptance plan |
| BFF-07 | The README and Local Admin architecture document contain older statements that conflict with the later Event Core auth-mode section | P1 documentation | Reconcile top-level docs to clearly describe two modes and mark historical local-only statements |
| BFF-08 | Auth/BFF tests exist but were not executed; no browser, HTTP, PostgreSQL or end-to-end verification is claimed | P0 release gate | Maintain authored/not-run status until explicitly authorized to run checks |

## 6. Required follow-up

1. Close BFF-01 logout and BFF-02 session restore design.
2. Produce a complete caller inventory: caller location, method, path template, query keys, body schema, expected response fields, UI state/error path.
3. Match each caller to BFF allowlist rule, Event Core HTTP branch, injected repository and authorization policy.
4. Add contract tests for every route rule and all UI call families; author tests only for now.
5. Reconcile Local Admin README and architecture docs so their first-page architecture statements match the optional Event Core auth mode.
6. Keep `INTERNAL_ONLY`; do not connect real client data or expose either service externally.

## 7. Execution restrictions and verification status

- Static source inspection only.
- BFF tests: authored, **NOT RUN**.
- Event Core unit tests: **NOT RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- No claim of production readiness or end-to-end operational integration.


## 8. Caller-by-caller route-family matrix follow-up

Created [KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md](KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md). It records more than 100 UI CRM request call-site occurrences grouped by feature, the relevant UI source line locations, BFF route-family patterns and Event Core handler branches. The BFF currently declares 81 CRM route-pattern entries.

Static result: no definite UI HTTP-verb versus BFF method-allowlist mismatch was identified in the traced route families. This is deliberately not called a complete contract match: request JSON schemas, response projections, dynamic values, every handler's injected repository/policy, and exhaustive negative cases remain open. The next pass must trace these contracts rather than infer them from route names.


## 9. Selected P0 payload contracts

The next source-level pass is recorded in [KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md](KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md). Lead create, reassignment/task handoff, lead detail update, buyer requirement save, shortlist add/update, calendar event create and canonical booking payloads were compared to Event Core validation and repository normalization. The selected payloads match statically. Buyer requirement `requestId` is audit metadata only, not a save idempotency key; shortlist predecessor-state policy remains unresolved.


## 10. Showing, attachment and finance command trace

The selected downstream command contracts are now recorded in [KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md](KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md). The UI payloads match the inspected Event Core HTTP allowlists and repository contracts. This trace also records the non-atomic multi-request showing feedback flow, attachment review retry ambiguity, page-scoped finance idempotency keys and incomplete finance read-model audit.


## 11. Deal document register BFF route correction — 2026-12-12

The current Local Admin app.js includes document register callers in the deal record card (list/detail, create, transition, attachment link), and Event Core crm-http.mjs exposes the matching handlers. The BFF allowlist was missing all four document-items route patterns, so those UI calls were rejected locally.

Fixed by adding four explicit route patterns to event-core-auth-proxy.mjs (current blob `00e69b68d811fb84f73c10e2ab1357f09357e111`). The BFF now has 85 CRM route patterns. A regression test covers collection/detail GET, create/transition/attachment POST, CSRF enforcement, unknown query rejection, unsupported methods and unknown subpaths (test blob `79fbbef4d20978dffa6632cdf3696e1f5b848fc4`).

This closes the statically identified BFF allowlist gap. It does not establish runtime success: tests NOT_RUN, browser acceptance NOT_RUN, Event Core/PostgreSQL acceptance NOT_RUN, and no CI was launched.

## Session lifecycle follow-up — logout route gap — 2026-12-12

**Status:** `SOURCE_GAP_CONFIRMED / IMPLEMENTATION_NOT_STARTED / RUNTIME_NOT_VERIFIED`.

Static trace across `auth-ui.js`, the Local Admin BFF, Event Core `http-server.mjs`, `employee-login-runtime.mjs` and `auth-session-store.mjs` found:

- The browser exposes login and MFA enrollment/verification only. `KEYOS_AUTH.clear()` clears the in-memory CSRF token when a session expires; it does not revoke the server session or clear the HttpOnly cookie.
- The BFF auth allowlist contains login and MFA routes only; it has no logout route.
- Event Core HTTP server dispatches login and MFA routes only; no `/api/auth/logout` handler is mounted.
- The canonical session store already implements `revokeCurrentSession({ actorId, sessionIdHash, requestId })`, but `employee-login-runtime.mjs` does not expose a logout HTTP handler or connect that method to a route.
- The Local Admin authenticated panel contains no sign-out control.

This is a genuine integration gap, not missing session-store capability. Do not treat clearing browser memory or waiting for idle/absolute expiry as equivalent to explicit logout. Follow-up should add a CSRF-protected same-origin logout endpoint that resolves the current trusted principal/session, calls `revokeCurrentSession`, clears the host-only HttpOnly session cookie using `serializeClearedSessionCookie()`, clears the in-memory CSRF token and returns the UI to the sign-in screen. Add HTTP/BFF/browser regression coverage before marking closed.

No code changed for this gap. No CI, tests, PostgreSQL, browser acceptance, migration or deployment was performed.


## 12. Current-main BFF and session-boundary reconciliation — 2026-12-24

The 81/85 CRM-pattern counts and multi-route MFA allowlist statements above are historical snapshots. Current-main source re-read establishes the following exact boundary:

- Current Local Admin BFF `event-core-auth-proxy.mjs` blob `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` has 15 explicit CRM route patterns. The current `AUTH_ROUTES` map contains only `POST /api/auth/login`; it does not allowlist MFA enrollment/verify or logout routes.
- Event Core retains a reserved MFA HTTP seam that returns `404 mfa_deferred`. MFA is deferred for every first-slice role by owner decision; the older MFA-route inventory in this document is not a current BFF capability.
- There is still no `/api/auth/logout` route through Event Core HTTP, BFF or Local Admin UI. The session-store revoke primitive is not a user-facing logout flow.
- The browser stores the synchronizer CSRF token in module memory. No CSRF-cookie rehydration/session-bootstrap path is present; a hard reload loses that in-memory token. The BFF does not persist the token or session cookie.
- BFF configuration continues to require a loopback Event Core upstream and an exact HTTPS Event Core Origin; Local Admin itself rejects non-loopback binds. No public HTTPS edge or trusted client-address propagation contract is approved.
- Event Core's login rate limiter keys the client bucket from the immediate TCP peer. Because `resolveSocketClientKey()` ignores forwarded headers, a shared BFF/reverse proxy would appear as one client address unless a separately reviewed trusted-proxy contract is designed. Do not solve this by trusting arbitrary forwarding headers.
- This remains source-level route and trust-boundary inspection. No BFF, HTTP, browser, PostgreSQL, tests, Actions, proxy, deployment or network probe was executed.

**Disposition:** KEEP this audit with the present addendum. BFF integration is a loopback-only source path, not an accepted public multi-user deployment. Logout and session restore remain open; MFA stays deferred. Product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

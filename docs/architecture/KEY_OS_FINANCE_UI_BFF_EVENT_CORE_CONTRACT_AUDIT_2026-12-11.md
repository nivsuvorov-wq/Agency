# KEY OS — Finance UI → BFF → Event Core contract audit
**Audit date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static inspection of Local Admin finance UI calls, BFF route allowlist and tests, Event Core HTTP routes, action policy, runtime composition, finance repositories/read models and test inventory. No tests or runtime processes were executed.

## 1. Executive conclusion

The previous audit note that the Finance route family was absent from the BFF is stale. Current source has an explicit, narrow Finance allowlist, and dedicated BFF tests exercise the Finance paths, methods, query keys and CSRF requirements.

The authenticated UI's Finance calls map to the explicit BFF allowlist. Event Core's broad CRM dispatch gate includes `/api/crm/finance/*`, and the handler has manager-only route checks. Mutations additionally require request-integrity verification and named action authorization. The Finance repository/read model independently require injected policy callbacks, which are composed in `first-slice-crm-runtime.mjs`.

**Main remaining gap:** the inspected server test inventory has repository/read-model tests and PostgreSQL assertion source, and the BFF tests use a mock upstream. It does not contain focused Event Core HTTP tests that prove Finance route role/action/CSRF/payload behavior through the composed runtime or actual Node HTTP boundary. This is a test-coverage gap, not evidence that the route is missing or that an authorization bypass exists.

## 2. UI-to-BFF path coverage

Static extraction of literal `/api/crm/` paths from `apps/local-admin/public/app.js` found these Finance endpoint families:
- `GET /finance/overview?from&to`
- `GET /finance/deals`
- `GET /finance/unreconciled-movements?limit`
- `GET /finance/expenses?limit`
- `GET /finance/agent-compensation/summary?from&to`
- `POST /finance/commission-bases`
- `POST /finance/movements`
- `POST /finance/movements/reconcile`
- `POST /finance/agent-compensation/allocations`
- `POST /finance/agent-compensation/payouts`
- `POST /finance/expenses`
- `POST /finance/expenses/:expenseId/payments`

The BFF declares exact path patterns for all these endpoints, including method-specific restrictions and query-key sets. The BFF additionally exposes `GET /finance/agent-compensation?limit&offset`, which is not currently used by the inspected UI call sites. It is still an explicit manager-facing route, not a wildcard.

The BFF's `finance routes are explicit, method-scoped, query-scoped and CSRF-protected` test covers six reads and seven mutations, missing CSRF, unsupported query keys, duplicate query keys, mutation query rejection, unsupported methods and unknown Finance paths. It uses a mocked upstream fetch and therefore validates the proxy boundary only.

The wider user-scenario audit records 79 exact BFF route declarations and a static comparison of the observed client URL templates with no unmatched UI path. The current review independently confirms that Finance is included in this allowlist.

## 3. Event Core HTTP route controls

In `crm-http.mjs`:
- The top-level CRM path classifier includes `path.startsWith('/api/crm/finance/')`, so Finance requests reach the authenticated CRM handler.
- Each Finance route enforces `principal.role === 'manager'`.
- Read routes validate accepted query keys and pagination/date ranges before delegating to the read model.
- Every Finance mutation route rejects query strings, requires `verifyMutationRequest`, and invokes a named `authorizeAction` capability before calling a repository.
- Mutation bodies use route-specific field allowlists and type/enum validation.
- Finance-specific read routes do not rely only on the HTTP role check: the read model applies injected authorization policies inside its read transaction.

### Route → action map

| HTTP mutation | Named action |
|---|---|
| `POST /finance/commission-bases` | `finance.commission_basis.record` |
| `POST /finance/agent-compensation/allocations` | `finance.agent_compensation.configure` |
| `POST /finance/agent-compensation/payouts` | `finance.agent_compensation.pay` |
| `POST /finance/expenses` | `finance.expense.record` |
| `POST /finance/expenses/:id/payments` | `finance.movement.record` |
| `POST /finance/movements` | `finance.movement.record` |
| `POST /finance/movements/reconcile` | `finance.movement.reconcile` |

Read routes use `finance.read` in the injected read-model policy. The explicit action policy in `authz.mjs` grants all Finance action keys to `manager` only. Unknown actions and roles fail closed.

## 4. Runtime composition and defense in depth

`first-slice-crm-runtime.mjs` composes:
- `createFinanceReadModel` with `authorizeReadFinance` and `authorizeReadDealFinance`; both require manager role and `authRuntime.authorizeAction(..., 'finance.read')`.
- `createFinanceRepository` with explicit callbacks for commission basis, agent allocation, expense, movement and reconciliation. Each callback checks manager role and the matching named action.
- The Finance repository itself revalidates the active actor from `key_users` inside the transaction and fails closed if a required callback is absent or false.
- The Finance read model requires explicit read callbacks, opens a repeatable-read read-only transaction, reloads the active actor and applies the policy before returning data.

This gives multiple independent checks: authenticated principal → route role/action/CSRF → repository/read-model policy → active database actor → domain validation and transactional constraints. Do not remove any layer merely because a previous layer checked the same role.

## 5. Existing test evidence and the missing layer

### Source-level tests present

- `event-core-auth-proxy.test.mjs`: Finance BFF path/method/query/CSRF allowlist test.
- `finance-repository.test.mjs`: requires transaction pool and all explicit policies; validation; policy callback failure; idempotency behaviour.
- `finance-read-model.test.mjs`: requires explicit read policies; date/pagination validation; read-only repeatable-read snapshot; policy failure rollback; deal finance scope.
- `finance-postgres-assertions.mjs`: schema/data invariants for commission basis, expenses, movements, reconciliation, reversals, payouts, expense payments and audit rollback.
- `authz.test.mjs`: named action policy is least-privilege and runtime authorizer denies by default.

### Focused test gap

In the inspected test inventory:
- `crm-http.test.mjs` has no Finance-specific HTTP route tests.
- `first-slice-crm-runtime.test.mjs` has actual Node HTTP tests for lead assignment, task completion, interactions and denial paths, but no Finance HTTP integration scenario.
- The BFF Finance test's fetch stub returns a canned success response; it does not call Event Core.
- PostgreSQL assertions exercise Finance repositories/schema directly, not the HTTP principal → action policy → repository composition.

### Required test additions

1. **HTTP read denial:** agent cannot read overview, deal finance, expenses, compensation or unreconciled movements; manager succeeds only with `finance.read`.
2. **HTTP mutation denial:** every mutation denies missing/bad CSRF, wrong role, denied named action, missing repository and malformed/extra body fields before DB writes.
3. **Runtime composition:** prove the configured callbacks in `first-slice-crm-runtime.mjs` reach the authoritative action authorizer and repository policy, not only test doubles supplied directly to `crm-http`.
4. **Actual Node HTTP boundary:** synthetic manager and agent sessions exercise representative read and write requests through the real HTTP server, including origin/CSRF and masked dependency failures.
5. **No side effects on denial:** assert no SQL write/audit insert occurs after failed authentication, CSRF, role or action checks.
6. **Deal-level read policy:** test the separate `authorizeReadDealFinance` path and verify it does not accidentally become broader than the finance-wide read contract.

Do not run these tests or GitHub Actions until the user's January 2027 restriction is lifted and they explicitly authorize it.

## 6. Status

- UI → BFF Finance path coverage: **SOURCE_PRESENT / STATICALLY_MATCHED**.
- BFF method/query/CSRF allowlist: **SOURCE_PRESENT / PROXY_TEST_AUTHORED**.
- Event Core Finance route handlers: **SOURCE_PRESENT**.
- Manager role + named action policy: **SOURCE_PRESENT / AUTHZ_UNIT_TEST_AUTHORED**.
- Finance repository/read-model policy and transaction checks: **SOURCE_PRESENT / UNIT_AND_PG_ASSERTION_SOURCE_PRESENT**.
- Composed Finance HTTP route acceptance: **NOT_VERIFIED / FOCUSED_TEST_GAP**.
- Production readiness: **NOT_APPROVED**; static source coverage does not establish environment, database, browser or operational acceptance.

No tests, PostgreSQL, browser, worker, scheduler or server were run.

## 10. Finance deal-picker pagination contract — 2026-12-12

The previously queryless BFF route `GET /api/crm/finance/deals` now allows only unique `limit` and `offset` parameters. Event Core validates integer bounds (limit 1–200; offset 0–100000) and forwards them to `financeReadModel.listDeals`. The read model fetches one extra row, returns at most the requested limit, and reports `hasMore` plus the applied offset. The Local Admin finance panel now requests and appends subsequent pages for this picker and for reconciliation, expenses, compensation and payout history. Compensation and payout continuation flags are independent.

Regression tests were added/updated at the BFF, Event Core HTTP and finance read-model layers. They are authored but **NOT_RUN**. No runtime, browser, PostgreSQL, CI or deployment acceptance is implied.


## Current-main reconciliation — 2026-12-24

The preceding audit describes feature/key-os-phase2-won-milestone-ui, not the current main composition. On main, Local Admin server.mjs forwards only the explicit auth and CRM me/agents/leads/tasks/catalogue routes; its BFF route table has no Finance route family. Event Core crm-http.mjs has no Finance handlers, and first-slice-crm-runtime.mjs does not compose Finance repositories/read models or Finance authorization callbacks. The current main CFO Cockpit is a separate local UI/view-model surface and is not connected to an active Finance API runtime.

Finance repositories, read models, adapter/kernel/snapshot modules, BFF/HTTP tests and UI source exist in the repository, but source presence is not runtime wiring. The current main source manifest and implementation catalog are authoritative for the present boundary. The branch audit's statements that Finance routes and policies are composed in the active runtime must not be applied to main.

All Finance tests remain authored/not-run for this inventory; no Event Core Finance route, PostgreSQL, browser, Actions or deployment acceptance is claimed. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

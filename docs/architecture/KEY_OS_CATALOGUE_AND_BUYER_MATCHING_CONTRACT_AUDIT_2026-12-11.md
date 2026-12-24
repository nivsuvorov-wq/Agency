# KEY OS — real-estate catalogue and buyer matching contract audit
**Audit date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static source inspection of Local Admin calls, BFF allowlist, Event Core HTTP handlers, catalogue and buyer-matching repositories, SQL migration 024 and test inventory. No tests or runtime processes were executed.

## 1. Executive conclusion

The catalogue and buyer-matching paths are present across the UI, BFF and Event Core. Their core business rules are not merely UI conventions: they are enforced again inside domain repositories and SQL transactions.

Confirmed:
- Catalogue reads accept active agent/manager principals; create/update are manager-only in both HTTP and repository layers.
- Buyer matching accepts active agent/manager principals. The repository locks the lead and enforces agent ownership or manager-wide scope before reading/writing a buyer requirement or shortlist.
- Suggested properties must be `available`, belong to active/completed projects and active developers.
- Adding a property to a shortlist rechecks that the requirement is active and the property is currently `available` under a row share lock, and relies on the unique requirement/property key for idempotent duplicate prevention.
- Writes are wrapped in transactions and write audit events.

**Main gap:** the inspected server test inventory has no focused catalogue repository tests, buyer-matching repository tests, Event Core HTTP route tests, or PostgreSQL acceptance path for migration 024. The only similarly named test is `crm-catalog-navigation.test.mjs`, which covers UI navigation/deep links, not domain integrity. This is a material test-evidence gap for the core real-estate sales journey.

## 2. UI and BFF route coverage

The Local Admin UI uses:
- `GET /api/crm/catalog/developers|projects|properties`
- `POST /api/crm/catalog/developers|projects|properties`
- `PATCH /api/crm/catalog/:kind/:id`
- `GET /api/crm/leads/:leadId/buyer-matching`
- `PUT /api/crm/leads/:leadId/buyer-matching`
- `GET /api/crm/leads/:leadId/buyer-matching/suggestions?limit=`
- `POST /api/crm/leads/:leadId/shortlist`
- `PATCH /api/crm/leads/:leadId/shortlist/:itemId`

The BFF has explicit patterns for all these route families, method restrictions and query-key sets. It requires the authenticated session cookie for CRM requests and a validated CSRF token for every non-GET mutation. This is source-level path exposure, not browser acceptance.

## 3. Catalogue contract

### Read path

`crm-http.mjs` delegates GET catalogue routes to `realEstateCatalogRepository.list`. The repository:
- validates active principal and permits only `agent` or `manager`;
- accepts bounded pagination, query, project and status filters;
- restricts object kinds to developers/projects/properties;
- uses a fixed per-kind table/column specification rather than caller-supplied SQL identifiers.

### Write path

Create and update require manager role in both the HTTP handler and repository. HTTP additionally requires request-integrity verification and rejects query strings on mutations. The repository:
- rejects unknown fields and validates object-specific values;
- validates developer/project parent status before linking new records;
- locks the updated row;
- writes property history for property create/status/price/details changes;
- writes a canonical audit event in the same transaction.

No named `authorizeAction` capability is currently used for catalogue create/update; the policy is manager-role-only in both layers. This is not automatically a security defect, but it is a consistency decision to record: either keep manager-only role authorization as the approved catalogue policy, or introduce explicit named actions only if KEY OS's action model is intended to govern this domain too. Do not silently add capabilities without owner approval.

## 4. Buyer matching and shortlist contract

### Lead scope

`buyer-matching-repository.mjs` validates active principal and roles `agent|manager`. Its `lockLead` query takes a row lock and applies:
- manager: may access the lead;
- agent: may access only a lead whose `responsible_user_id` is the current principal.

This is enforced inside the repository for get, save, suggest, add-property and update-shortlist operations. The browser does not choose actor identity.

### Requirement write

Saving a buyer requirement:
- locks the lead;
- validates and normalizes requirement fields;
- uses one requirement per lead (migration 024 unique key);
- writes audit history in the same transaction.

### Suggestions

Suggestion query:
- requires active requirement and at least one meaningful matching criterion;
- returns only `available` properties;
- requires project status `active|completed` and developer status `active`;
- excludes properties already present in a non-removed shortlist;
- calculates a transparent criterion-count score and bounds result count.

### Add/update shortlist

Adding a property:
- locks the lead and requirement;
- requires the requirement to be active;
- rechecks property status `available` using `FOR SHARE`;
- relies on unique `(requirement_id, property_id)`;
- returns an idempotent duplicate for an already active entry, and can restore a removed entry;
- writes an audit event for new/restored entries.

Updating a shortlist item re-locks the lead, verifies the item belongs to the lead's requirement and validates status/position/note fields.

Buyer matching has no separate named action keys in the current action policy. Access is currently based on authenticated active agent/manager principal plus repository-enforced lead scope and CSRF at the HTTP boundary. Treat this as a deliberate current policy, not proof that every future buyer-matching command should be role-only.

## 5. Test inventory and acceptance gap

Inspected test inventory:
- `crm-catalog-navigation.test.mjs`: UI navigation/deep-link behavior only.
- `crm-http.test.mjs`: no catalogue or buyer-matching route-specific tests found.
- No `real-estate-catalog-repository.test.mjs` found.
- No `buyer-matching-repository.test.mjs` found.
- PostgreSQL acceptance harness does not explicitly apply migration 024.
- BFF proxy tests cover some broad route families, but do not replace Event Core repository/HTTP/DB tests; the inspected proxy tests do not provide full suggestion/shortlist domain acceptance.

### Required focused tests

**Catalogue**
1. Agent and manager can read; inactive/unknown roles denied.
2. Agent create/update denied before DB write; manager create/update succeeds only with CSRF.
3. Unknown fields, invalid parent references/status, invalid unit/property values rejected.
4. Developer → project → property relationships and history/audit rows are transactionally consistent.
5. Property status and price history is written atomically with the update; injected audit failure rolls back the property change.

**Buyer requirements**
1. Agent can access only assigned lead; manager can access agency leads; unassigned/nonexistent/out-of-scope leads do not leak.
2. One requirement per lead; validation of budget/rooms/area bounds and enum arrays.
3. Save/update and audit event are atomic; duplicate request semantics are deterministic.

**Matching and shortlist**
1. Suggestions exclude unavailable properties, inactive developers/projects, and already shortlisted units.
2. Matching criteria and score behave deterministically for null/partial criteria.
3. Add-to-shortlist rejects reserved/sold/off-market properties at transaction time.
4. Concurrent add requests produce one shortlist row and deterministic duplicate response.
5. Restoring a removed shortlist item preserves identity and audit history.
6. Cross-lead shortlist item IDs cannot be updated through another lead's route.
7. Injected audit failure rolls back requirement/shortlist mutations.

**HTTP and BFF**
1. Exercise every route/method/query combination; require CSRF for PUT/POST/PATCH.
2. Verify role/lead scope failures occur before repository mutation.
3. Verify strict body allowlists and invalid UUID handling.
4. Exercise through the composed CRM runtime and actual Node HTTP boundary, not only direct repository calls.

## 6. Status

- Catalogue UI/BFF/Event Core paths: **SOURCE_PRESENT / STATICALLY_MATCHED**.
- Catalogue role and domain validation: **SOURCE_PRESENT**.
- Buyer-matching UI/BFF/Event Core paths: **SOURCE_PRESENT / STATICALLY_MATCHED**.
- Buyer lead scope and availability checks: **SOURCE_PRESENT**.
- Catalogue/buyer repository unit tests: **NO_FOCUSED_TEST_FOUND**.
- Catalogue/buyer Event Core HTTP tests: **NO_FOCUSED_TEST_FOUND**.
- Migration 024 PostgreSQL acceptance: **NOT_IN_INSPECTED_HARNESS**.
- End-to-end catalogue → requirement → suggestions → shortlist → booking: **NOT_ACCEPTED**.

No tests, PostgreSQL, browser, worker, scheduler or server were run.


## Current-main reconciliation — 2026-12-24

This 2026-12-11 audit is a branch snapshot and its original test-inventory conclusion is no longer current. Main now composes the canonical real-estate catalogue and Buyer Matching repositories in first-slice-crm-runtime.mjs; the corresponding HTTP handlers and Local Admin catalogue BFF route are present. Active schema migrations are 023 (catalogue), 024 (Buyer Matching) and 025 (Buyer Matching V2 requirement metadata). Focused repository/evaluator/HTTP/source-guard test files are present, but they have NOT_RUN in this inventory.

The full flow is still not release-accepted: booking/deal lifecycle is not mounted; PostgreSQL, browser and end-to-end acceptance have not run. Main buyer-matching read code still uses SELECT * FROM key_buyer_requirements rather than the explicit projection proposed in #209. #192 remains OPEN / DRAFT for inventory eligibility and project/developer/property status revalidation; #209 remains OPEN / DRAFT for named lead-read authorization and projection, and its real-estate-catalog-repository.mjs candidate blob is corrupted and must not be used as an integration source.

Use the current implementation catalog and machine-readable source manifest for main status. Do not retain the old NO_FOCUSED_TEST_FOUND statement as a current-main fact. No tests, PostgreSQL, browser, Actions or deployment acceptance was run.

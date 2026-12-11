# KEY OS — Twenty global search transfer audit

**Status:** source-level donor comparison and one targeted transfer. Runtime acceptance pending.  
**KEY OS branch:** `feature/key-os-workflow-steps-integrated`, PR #151.  
**Twenty snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`.

## 1. Twenty search implementation inspected

- `packages/twenty-server/src/engine/core-modules/search/search.resolver.ts` — authenticated search resolver, validation and permission guards.
- `packages/twenty-server/src/engine/core-modules/search/services/search.service.ts` — metadata-driven object selection; active/searchable object filtering; included/excluded object lists; per-object rank; cursor; search-vector query and CJK substring fallback.
- `packages/twenty-server/src/engine/core-modules/search/dtos/search-args.ts` — validated search input, limit, filters, object inclusion/exclusion and cursor.
- Frontend command-menu search in `packages/twenty-front/src/modules/command-menu` — global command/search entry point.

Donor patterns worth preserving:
1. Search is server-side and passes through authentication and permission guards.
2. Searchable object metadata determines which object types/fields are eligible.
3. Results are ranked across object types and records, rather than relying only on last-updated time.
4. Search supports cursor pagination and filters.
5. Text search uses PostgreSQL search vectors with a substring fallback for CJK scripts.
6. Frontend search is a command-menu workflow, not an isolated page.

## 2. Existing KEY OS implementation

- `crm-global-search-repository.mjs` uses one parameterized SQL CTE across leads, contacts, tasks, deals, developers, projects and properties.
- Agent scope is explicit in SQL: leads/deals/interactions are constrained to currently owned leads; contacts require at least one visible lead; tasks are visible when assigned to the agent or linked to an owned lead. Managers use the active manager principal and agency-wide scope.
- Agency property catalogue records are searchable by agents and managers as shared agency inventory.
- Query normalization uses NFKC, whitespace normalization, control-character rejection and a bounded query length.
- Matching is case-insensitive substring matching. Results are sorted by record timestamp, then kind and ID; there is no relevance rank or cursor.
- The frontend already has 250ms debounce, stale-request sequence protection, a 50-result request, Ctrl/Cmd+K, Escape, arrow-key navigation, Enter selection and deep links for the existing result types.

## 3. Confirmed gap and transfer

**Gap:** canonical `key_interactions` were not included in global search, even though interaction notes/outcomes are searchable CRM content and interactions have their own record view.

Implemented:
- Added an interaction branch to the existing global-search CTE.
- Search matches contact identity, channel, direction, outcome and notes.
- Interaction results retain the lead ID and are filtered by the same current lead-owner predicate as other agent-visible CRM records; managers retain agency-wide access.
- Added the interaction result label and deep-link mapping to the existing interactions record browser.
- Added source-contract test `crm-global-search-interactions.test.mjs`.

No new search service, index, interaction aggregate or generic metadata-search engine was added.

## 4. Deliberately not transferred now

| Twenty capability | KEY OS decision |
|---|---|
| Metadata-driven search over arbitrary active/searchable objects | Keep the explicit canonical-object union for the first agency product. Dynamic object metadata is not yet a requirement for search. |
| Search-vector ranking and cross-object relevance | Candidate performance/relevance enhancement after realistic catalogue and CRM volumes are known. Current query is parameterized and appropriate for source-level MVP scope; do not introduce new generated search-vector storage without measurement. |
| Cursor pagination and arbitrary filters | Current command menu intentionally requests a bounded first page. Add pagination only if real use shows the 50-result cap is insufficient. |
| CJK fallback | Keep in mind for future internationalization; current product language and search corpus do not yet justify a separate fallback engine. |

## 5. Acceptance and verification boundary

Source-level contract test added; it was **not executed**. GitHub Actions remain blocked by usage limits. No query plan, PostgreSQL runtime, browser or load test was performed.

Acceptance must verify:
1. Interaction search matches channel, direction, outcome and notes.
2. Agent A cannot find interactions attached only to Agent B's leads.
3. Managers can search agency interactions.
4. Search results navigate to the correct interaction record.
5. Existing lead/contact/task/deal/catalog search and keyboard navigation remain unchanged.
6. Query plans remain acceptable on realistic data volumes before adding FTS or indexes.

## 6. Next donor-transfer work

Inspect Twenty's record-page and command-menu navigation against KEY OS deep-link restoration, global search selection and record-page layouts. Reuse the current workspace state and metadata-driven page layout; do not add another navigation/router state system.

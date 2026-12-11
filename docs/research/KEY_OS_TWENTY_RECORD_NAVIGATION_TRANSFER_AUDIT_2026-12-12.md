# KEY OS — Twenty record navigation and deep-link transfer audit

**Status:** source-level donor comparison and targeted navigation fixes. Runtime acceptance pending.  
**KEY OS branch:** `feature/key-os-workflow-steps-integrated`, PR #151.  
**Twenty snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`.

## 1. Twenty implementation inspected

Reviewed the following concrete frontend components:

- `modules/command-menu-item/components/RecordIndexCommandMenu.tsx`
- `modules/command-menu-item/components/RecordShowCommandMenu.tsx`
- `modules/command-menu-item/engine-command/components/NavigationEngineCommand.tsx`
- `modules/command-menu-item/engine-command/components/HeadlessNavigateEngineCommand.tsx`
- `modules/command-menu-item/engine-command/components/HeadlessOpenSidePanelPageEngineCommand.tsx`

Donor behavior:
- Record-index and record-show command menus are contextual to the active object, selected record and workspace surface.
- Navigation commands resolve object metadata to canonical application paths rather than assembling arbitrary route strings in each command.
- Navigation outside split view and navigation inside a side panel are distinct operations.
- Record-level command availability depends on record context and layout customization state.

Transfer decision: retain these behavioral principles, but do not transplant Twenty's React/Jotai command-menu framework into the current Local Admin surface. KEY OS already has a URL/state restoration mechanism and no requirement has been approved for a second navigation framework.

## 2. Existing KEY OS navigation foundation

The Local Admin already provides:
- canonical query parameters for lead and metadata-object workspaces;
- record and saved-view deep links;
- browser back/forward handling through `pushState`, `replaceState` and `popstate`;
- workspace snapshots scoped to the authenticated user ID;
- restoration of object views, selected records, filters, sorts, viewport and record-page context;
- global search keyboard navigation (Ctrl/Cmd+K, Escape, arrows and Enter);
- existing record-page layout and widget configuration.

These mechanisms are retained. No parallel router, command-menu engine, side-panel framework or new persistence layer is justified by this comparison.

## 3. Confirmed gap

The real-estate catalogue was not at the same navigation standard as CRM records:

1. Selecting a developer, project or property from global search changed only in-memory workspace state. It did not write a catalogue route.
2. The selected catalogue record was not serialized in the URL.
3. Clicking a catalogue row changed only `selectedId`; it did not create a browser-history entry.
4. Catalogue query and selected record were present in history snapshots, but the URL itself could not restore them after a copied link or a fresh page load.
5. `loadRealEstateCatalog` reset selection to the first returned row, overwriting a restored selection during reload/back-forward navigation.

This is a user-visible navigation defect, not a request to add a new subsystem.

## 4. Targeted transfer implemented

Updated the existing `apps/local-admin/public/app.js`:

- Added `crmCatalogQuery` and `crmCatalogRecord` URL parameters.
- Validated the selected record ID before restoring it.
- Extended the existing section URL reader/writer and restoration path to include catalogue kind, query and selected record.
- Added a small helper that pushes catalogue navigation state through the existing History API and retains the prior workspace snapshot.
- Global-search catalogue results now create a restorable catalogue route with the selected canonical record.
- Manual catalogue row selection now updates the route and browser history.
- Catalogue reload retains the selected record when it is present in the returned result set; it no longer unconditionally selects the first row.

No new repository, API, database table, migration, record aggregate or navigation framework was added.

## 5. Source-contract coverage

Added `apps/event-core/server/tests/crm-catalog-navigation.test.mjs` to cover:
- catalogue query/record URL serialization and restoration;
- preserving the selected record during catalogue reload;
- global-search result navigation and history entry creation;
- manual catalogue selection and prior-entry preservation.

The test file is source-level coverage only. It has **not** been executed. GitHub Actions remain unavailable due to usage limits. No browser/runtime acceptance was performed.

## 6. Acceptance checklist

When a runner/browser is available, verify:
1. Search for a developer, project and property; selecting each creates the correct catalogue URL.
2. Refreshing the page restores the same catalogue kind, query and selected record.
3. Copying the URL into a new authenticated session restores the same record only if the server allows access to it.
4. Selecting another row and pressing Back restores the previous selected row; Forward restores the next one.
5. Switching catalogue kinds preserves correct selection semantics and does not retain an ID from another object type.
6. A stale or inaccessible record ID fails closed to a valid list state without leaking record data.
7. Existing lead/object record deep links and saved-view restoration remain unchanged.

## 7. Scope boundary and next step

Do not copy Twenty's React/Jotai command-menu stack into KEY OS. The current URL/history state model is the appropriate foundation for this Local Admin implementation.

Next priority is to inspect the existing secure attachment lifecycle against Twenty's file-storage/upload architecture, because the signed-contract V1 path is still blocked between upload quarantine and trusted clean/available state. Preserve the existing attachment aggregate and manager-confirmed signing semantics; AI/OCR remains deferred.


## 8. Additional lead-record tab deep-link correction

A second navigation gap was found while comparing the current route contract with Twenty's record navigation behavior: lead URLs included the selected record but not its selected record-page tab. A copied URL opened the record on the default details tab even when the source user was viewing timeline, matching or relations.

The existing URL/history implementation now writes the validated `crmRecordTab` parameter for selected lead records, restores only known tabs, applies the role allowlist (timeline remains agent-only), and pushes a history entry when the user changes tabs. Section navigation removes the lead-tab parameter.

Added source-contract test:
- `apps/local-admin/tests/crm-record-tab-deep-link.test.mjs`

This extends the current route model; it does not add a router, command-menu framework or new persistence layer. Static source read-back only; test and browser acceptance remain pending.

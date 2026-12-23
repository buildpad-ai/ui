# @buildpad/ui-form

## 3.13.0

### Minor Changes

- 4bf0e5b: Form builder: new field types and a submission view that is editable or read-only by the user's rights. Additive; existing `fb_definitions` render as before.

  - **Field types** (`kind` on a field config): `decimal`, `phone` (regex validation), `repeater` (repeating group: rows of child fields saved as a list in the extras JSON, new `Repeater` interface), `instruction` and `divider` (display-only, store nothing). Helpers `createFormElement`, `isDisplayElement`, `validateRepeaterRows` in `@buildpad/utils`.
  - **Edit by permission**: `DynamicForm access="auto"` shows an existing submission from its version, editable or read-only (per field) according to the user's rights, from the Engine's per-item rights endpoint (`GET /api/permissions/me/:collection/:id`); only on a backend without that endpoint is it worked out in the browser from `/permissions/me` (`rightsFromAccess`). `resolveItemRights` overrides both. Only ever narrows access.

- bced3c8: SG Enable gap fixes (the requests still PARTIAL after the 2026-12-17 re-record):

  - **Registry**: `packages/registry.json` regenerated, so `buildpad add revision-history` works; `pnpm registry:check` now names every template entry missing from the generated registry.
  - **RevisionHistory** (FB-08) asks `/api/revisions` for the flat fields the Engine accepts (`action`, `timestamp`, `user_id`) instead of `activity.*` (which the Engine answers with 400), and resolves user names from `/api/users` when readable.
  - **ExportButton** (FB-14, new): CSV / JSON export through `POST /api/utils/export/:collection`, then download of the stored file. `exportCollection` / `downloadExport` in `@buildpad/services`, `useExport` in `@buildpad/hooks`.
  - **ConfigTransferPanel** (FB-15, new): the app-side configuration export / import screen over `/api/config-transfer` (revisions with publish and download, import of a revision file, dry run and apply with the plan and conflicts, import state). Access is the Engine's: a project administrator or the `config:transfer` key publishes, only a project administrator imports, dry-runs and applies. `configTransfer` client in `@buildpad/services`, `useConfigTransfer` in `@buildpad/hooks`.
  - **API integration groups** (FB-03): the call sends the form key (`form`), so the Engine binds the service to that form only; a service's `$error.field` refusal shows under that field; the designer's service name is a picker of active `form_action` services (`useFormActionServices`), typed text when the list cannot be read.
  - **Files junction** (FB-04): `CollectionForm` reads a files field's junction from `/api/relations` when its options do not name it, so a junction not called `<collection>_daas_files` loads and saves.
  - **Validation** (FB-02, FB-09): an integer field keeps a typed `2.5` and says "Enter a whole number." instead of saving `2`; a field the server refused shows its message once (under the field); the FormBuilder has a validation-rule editor (regex, at least, at most, message) for plain column fields, versioned with the form.
  - **Drafts** (FB-06): a "draft restored" notice at the top of a form filled from the user's draft.
  - **Optimistic locking** (FB-08): `CollectionForm` in edit mode re-reads the ETag on window focus and every `staleCheckIntervalMs` (default 60000; 0 focus only; negative off) and says when someone else changed the record, before a save fails.
  - **Rights calls** (FB-11): DynamicForm cards mounting together share one definition, versions and rights request per record (`sharedRequest`), instead of one each.
  - **WorkflowInbox** (WF-07, WF-08): state and collection filters and the "All matching" current assignee are pickers; the Assignee column shows names; "you" and Release (instance detail) use the DaaSProvider's signed-in user when `currentUserId` is not passed; the `workflows-routes` template adds `/workflow-inbox` and `/workflow-inbox/[id]` (instance detail with the Engine's work features).
  - **X-Buildpad-Client** header: `<app>/<version>` (`clientName`/`clientVersion`, else `NEXT_PUBLIC_APP_NAME` / `NEXT_PUBLIC_APP_VERSION`) on same-origin and server-side DaaS requests, and forwarded by the proxy. A cross-origin browser call sends it only with `sendClientHeader: true` in the DaaS config, because a backend whose CORS allow-list lacks the header would refuse the preflight.

  Round 3 (2026-12-18):

  - **One message per refused field** (FB-02, FB-03, FB-09): `FormField` no longer draws its own alert line under the interface (every stock interface shows its `error`), and the `VForm` summary lists a visible field by name only; the message text appears in the summary only for a hidden field or one not on the form. Holds for a client-side rule refusal, an Engine 400 `FIELD_VALIDATION_FAILED` and an API-integration `$error.field`.
  - **Number inputs** (FB-02): a letter typed or pasted into a decimal/float field shows "Enter a number." (integer: "Enter a whole number.") instead of vanishing.
  - **Engine error messages** (FB-02): `ApiRequestError.message` is now the Engine's sentence (e.g. "Validation failed for email: Enter a valid email"); `raw` keeps `API error: <status> - <body>`, `code` and `fields` (`extensions.fields[]`) are on the error. `downloadExport` throws `ApiRequestError`. `parseDaaSError` / `toDaaSRequestError` read `raw`.
  - **Own records / my team** (FB-11): each granted cell of `StatePermissionsEditor` has a records scope (all, own records only, my team) and the workflow binding takes `team_field` / `user_team_field`; publishing writes the Engine's rule shape (`{_and: [{status: {_in}}, {user_created: {_eq: "$CURRENT_USER"}}]}`, team: `{<team_field>: {_eq: "$CURRENT_USER.<user_team_field>"}}`, several scopes joined by `_or`). `setStateCellScope`, `stateScopeFilter`.
  - **File limits on the field** (FB-04): publishing a form writes each column field's builder `file_limits` into `daas_fields.options` (`file_limits: {accept, max_size, max_files}` plus `accept`/`maxSize`/`maxFiles`, other options kept), so the Engine enforces them; a failed write is the `file_limits_sync_failed` publish warning. `withFieldFileLimits`, `syncFileLimits`.
  - **Config transfer conflicts** (FB-15): `ConfigTransferPanel` resolves a dry run's `local_object` conflicts per object (adopt existing / create new) through `POST /api/config-transfer/id-map`, then dry-runs again. `configTransfer.adoptIdMap`, `localObjectConflicts`, `idMapEntryFor`, `ConflictResolver`.
  - **Workflow labels** (WF-05, WF-07): "Current assignee" without "(user id)"; Transition History "Transitioned By" and the assignee from -> to show user names (`useUserNames`, falls back to the id); the `/workflow-inbox` page passes default record columns (`date_created` as "Submitted") and timestamp cells render as local date-times.

### Patch Changes

- Updated dependencies [62db628]
- Updated dependencies [4769c35]
- Updated dependencies [4bf0e5b]
- Updated dependencies [d533605]
- Updated dependencies [ce7e5dd]
- Updated dependencies [4fa068e]
- Updated dependencies [8f75b09]
- Updated dependencies [0f2de67]
- Updated dependencies [4f6f1f1]
- Updated dependencies [218c25e]
- Updated dependencies [a640b46]
- Updated dependencies [67b27fc]
- Updated dependencies [f553907]
- Updated dependencies [bced3c8]
- Updated dependencies [abdf220]
- Updated dependencies [3f4bb15]
- Updated dependencies [8462dce]
- Updated dependencies [1010c29]
- Updated dependencies [30d34eb]
  - @buildpad/ui-interfaces@3.13.0
  - @buildpad/types@3.13.0
  - @buildpad/utils@3.13.0
  - @buildpad/services@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [edd6248]
- Updated dependencies [3b5c4c1]
  - @buildpad/services@3.12.0
  - @buildpad/ui-interfaces@3.12.0
  - @buildpad/types@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/services@3.11.0
- @buildpad/types@3.11.0
- @buildpad/ui-interfaces@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/services@3.10.0
- @buildpad/types@3.10.0
- @buildpad/ui-interfaces@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/services@3.9.0
- @buildpad/types@3.9.0
- @buildpad/ui-interfaces@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0
  - @buildpad/ui-interfaces@3.8.0
  - @buildpad/types@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/services@3.7.0
  - @buildpad/ui-interfaces@3.7.0
  - @buildpad/types@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [4b2e73f]
  - @buildpad/utils@3.6.0
  - @buildpad/services@3.6.0
  - @buildpad/ui-interfaces@3.6.0
  - @buildpad/types@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/services@3.5.2
- @buildpad/types@3.5.2
- @buildpad/ui-interfaces@3.5.2
- @buildpad/utils@3.5.2

## 3.5.1

### Patch Changes

- 138dd01: Fixes found while capturing the docs screenshots:

  - `DaaSProvider` loads the current user when `config.url` is `''` (same-origin requests through the app's `/api` proxy). It skipped the request because the empty URL was treated as unset, so `isAdmin` stayed `false` and `/forms/new` hid "Start from scratch" from admins.
  - Form builder forms show each titled section's heading on the rendered form, as a `presentation-divider` at the top of the section. `group-raw` sections drew no title.
  - A form builder field's label override (or schema note) is the field's label on the rendered form, as it is in the builder, through the new `FieldMeta.name`. It was shown as a help tooltip beside the column name instead.
  - VForm no longer draws a field label above a `presentation-divider`: the divider's title is its heading.
  - `FilterPanel` rule rows wrap instead of overflowing narrow hosts such as the form builder's conditions editor.
  - `FileInfoPanel` no longer nests a `<p>` inside a `<p>` in its ID row.

- Updated dependencies [138dd01]
  - @buildpad/types@3.5.1
  - @buildpad/utils@3.5.1
  - @buildpad/services@3.5.1
  - @buildpad/ui-interfaces@3.5.1

## 3.5.0

### Patch Changes

- 86f8e3b: Rebrand the design system to BuildPad "Ink & Ember", aligned with buildpad.ai. Default buttons are now ink pills and badges default to the light variant. The brand orange (`#fd7f15` / `#e86a00`) marks interactive state and focus. Neutrals are cool greys, and headings use Inter Tight. Mantine's built-in `red` / `green` / `yellow` / `blue` / `orange` hues now resolve to the semantic danger / success / warning / info / primary scales. Light, outline and dark-mode filled variants are tuned for WCAG AA. Adds `--ds-cta-*`, `--ds-focus-border`, `--ds-shadow-xs` and `--ds-letter-spacing-*` tokens; `--ds-brand-navy-*` remain as deprecated aliases. Existing apps pick it up with `buildpad upgrade --design`. Components that used blue for "selected" states now use the theme primary.

  Theme fixes in the same release:

  - Default tabs get a 1px hairline rail and a square-ended ember indicator.
  - Every input, not just TextInput / NumberInput / Select, gets the shared field-label style.
  - Subtle ActionIcons keep the neutral hover wash, and filled ones keep their own hover colour.
  - Unchecked Checkbox / Radio stay visible in dark mode.
  - Checked Checkbox.Card / Radio.Card get the ember selected wash.
  - Pagination's first / previous / next / last controls have accessible names.
  - The sign-in hero no longer mentions Tailwind slate.

- Updated dependencies [86f8e3b]
- Updated dependencies [69db27a]
  - @buildpad/ui-interfaces@3.5.0
  - @buildpad/services@3.5.0
  - @buildpad/types@3.5.0
  - @buildpad/utils@3.5.0

## 3.4.1

### Patch Changes

- @buildpad/services@3.4.1
- @buildpad/types@3.4.1
- @buildpad/ui-interfaces@3.4.1
- @buildpad/utils@3.4.1

## 3.4.0

### Minor Changes

- 7936cdf: Item routes, the item form's field rules and per-item access, a failed permissions load, and "Is empty" on json fields.

  **Create route is `+`; a row keyed `new` opens for editing** (`isNewItem`, `ListM2A`)

  - `isNewItem` knows only `+` (and its encoding `%2B`, and no key) as a new item. `"new"` is an item's key now: a row whose manually entered key is `new` opens for editing instead of an empty create form, and `isExistingItem("new")` is true.
  - **Hosts:** route item creation to `/content/<collection>/+` (not `/new`) and pass that segment through `isNewItem`, as the content page template does. A link or bookmark to `…/new` now opens the item keyed `new` (usually "not found"). The Users, Roles, Policies, Workflows, Workflow assignments and Cron detail components still accept `new` as well as `+` for their own (uuid-keyed) pages.

  **Item form checks the field rules before saving** (`CollectionForm`, `VForm`)

  - `meta.required` and `meta.validation` (the filter rule a field's Validation tab stores) are checked before every save: the Create / Save button, the save options, and Ctrl/⌘+S and Ctrl/⌘+Shift+S. Nothing is sent while one fails; the form shows "Validation failed. Please fix the highlighted fields." and each failing field its message (the field's validation message for a failed rule, "This field is required" for a missing value). Conditions are applied first; hidden and read-only fields are not checked; a rule is checked when the field holds a value. The items API does not check these rules.
  - New `validateItem(item, fields)` in `@buildpad/ui-form`. A `_regex` rule may be written as `/pattern/flags`.

  **Access for one item** (`CollectionForm`)

  - New optional `accessOverride` prop (`{ create?, update?, delete? }`, each like a `/api/permissions/me` action entry): applied over the user's permissions for that form only, each named action replacing the collection's entry; its `fields` limit what is editable, as a grant's do. For example a user's own profile, which the DaaS users API lets them edit without an update grant. Applied only after a permissions load succeeds.

  **A failed permissions load shows a load error with Retry** (`CollectionList`, `CollectionForm`, `PermissionsService`)

  - When `/api/permissions/me` fails, the list (rows still shown) and the item form (read-only) show "Your permissions could not be loaded, …" with a Retry button. Create, edit, delete and archive stay off, also for an administrator, until a load succeeds; Retry asks again. An empty map from a successful load still means no access, with no error.
  - New `PermissionsService.loadMyCollectionAccess(forceRefresh?)`: the same cached request as `getMyCollectionAccess`, but it rejects when the request fails (`getMyCollectionAccess` still resolves to `{}`). New strings `collections.list.errors.permissionsLoadFailed` and `collections.form.errors.permissionsLoadFailed`.

  **"Is empty" on a json field** (`applyFilterToQuery`)

  - `applyFilterToQuery`, `applyFilter` and `applyFieldOperators` take an optional `{ jsonFields }` (the table's jsonb columns). On those, "Is empty" (`_empty`) matches NULL, `{}` and `[]`, and "Is not empty" none of them; comparing a jsonb column with `''` failed the request. Without it nothing changes.

### Patch Changes

- Updated dependencies [7936cdf]
  - @buildpad/utils@3.4.0
  - @buildpad/services@3.4.0
  - @buildpad/ui-interfaces@3.4.0
  - @buildpad/types@3.4.0

## 3.3.0

### Minor Changes

- 6fbf23e: Content list, item form and relational fields: the defects the BuildPad Studio's browser tests pinned.

  **Permissions fail closed** (`CollectionList`, `CollectionForm`)

  - An empty `/api/permissions/me` access map (a user with no grants at all, or a failed permissions request) gave full access: Create and Delete were enabled in the list and the create form (also `/users/new`) was editable. An empty map now grants a non-administrator nothing; an administrator (`isAdmin`) keeps full access. No new UI is shown for a failed permissions request; the list and form simply have no write controls.

  **List** (`CollectionList`, `FilterPanel`, `VTable`)

  - Right-clicking a column header no longer crashes the page ("Menu component was not found in the tree"); the Sort / Alignment / Hide field menu opens.
  - The list's own "Clear all" also clears the filter panel: reopening it no longer shows (and re-sends) the old rules. `FilterPanel` now follows a `value` changed outside it.
  - A filter switched from "Is null" (or another no-value operator) to an operator that takes a value starts with an empty value instead of sending `true`.
  - Clearing a number filter's value no longer breaks the list (it sent `_eq: ""`); an empty value is null, as on a new rule.
  - "Select all" on another page adds that page to the selection instead of replacing it, and the header checkbox describes the rows on the page shown. Clearing it removes only that page's rows.
  - Refresh also updates the "(filtered from N)" total.
  - Resizing a column no longer reloads the rows on every pointer move.
  - Releasing a column resize inside its header no longer sorts the column, and clicking a column's "Reorder column" grip no longer sorts it.
  - A failed field load shows "Failed to load collection fields." instead of "No visible fields found … Verify the collection exists" (`FieldsService.readAll` no longer turns a failed request into an empty field list). The message no longer carries a developer hint about the Storybook host.
  - Column headers of fields with `meta.translations` use the translation for a new optional `locale` prop.

  **Item form** (`CollectionForm`, `VForm`)

  - "Save and Stay" keeps the edited item open: it no longer calls `onSuccess` (whose host left the page).
  - "Save and Create New" on a create form starts an empty form; it kept the saved values and the success banner, and the next Create made the same item again.
  - "Save as Copy" only creates the copy. It used to save the edits into the original first, and left them there when the copy failed.
  - Typing a field's loaded value back makes the form unedited again (Save and "Discard Changes" are disabled), and a reverted field keeps its value after another field is saved.
  - A failed save shows the backend's own message instead of `API error: 500 - {"error":"…"}`, and DaaS validation errors are listed per field. `apiRequest` now throws an `ApiRequestError` (exported) whose message is unchanged and which also carries `status`, `body`, `errors` and `detail`.
  - Ctrl/⌘+S runs "Save and Stay" and Ctrl/⌘+Shift+S "Save and Create New", as the save options menu shows (with `showSaveOptions`).
  - The save options and these shortcuts check required fields first, as the Create / Save button does; nothing is sent while a field is invalid.
  - Field labels follow a new optional `locale` prop (forwarded to `VForm`). `VForm`'s own `locale` now takes effect (every field was named with its first translation), and a locale without a region (`id`) matches a translation with one (`id-ID`).
  - A user field named `sort` is shown in the form (it was hidden by its name).
  - Retrying a create whose junction write failed no longer creates the item a second time, and no retry writes a junction row twice.
  - A files field's picks, uploads and removals are written when the item is saved (after it is created, for a new item): Cancel undoes them, and files picked while creating an item are no longer dropped. A `Files` field outside the form that saves its item writes at once, as before (new `ItemSaveHostProvider` / `useSavedByItemHost` in `@buildpad/services/relational-ui-context`).

  **Relational fields** (`SelectDropdownM2O`, `ListM2A`, `useRelationM2A`)

  - The M2O "Create New" dialog is a create form for the related collection (the relational UI context's `CollectionForm`); the new item becomes the field's value. It was a stub. The `createModal.notImplemented` string is no longer shown and is deprecated.
  - Enter in the M2O search box no longer saves the whole item.
  - The M2O Select dialog (modal layout) lists the related items when it opens, and a slow answer no longer replaces newer search results.
  - An M2A field names its collections by their name, not by their display template ("{{text}}").
  - M2A rows and their Remove / Undo buttons are no longer announced as disabled: the drag attributes are on the drag handle.

  **Item keys** (`ItemsService`)

  - A primary key holding "/" (or "?", "#", "%") is encoded in the item URL, so such an item can be opened, saved and deleted. An app routing to items by key decodes the key from its URL before passing it on.

### Patch Changes

- Updated dependencies [54238ba]
- Updated dependencies [6fbf23e]
- Updated dependencies [0a2ed8a]
  - @buildpad/services@3.3.0
  - @buildpad/ui-interfaces@3.3.0
  - @buildpad/utils@3.3.0
  - @buildpad/types@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [1fc676e]
  - @buildpad/utils@3.2.0
  - @buildpad/services@3.2.0
  - @buildpad/ui-interfaces@3.2.0
  - @buildpad/types@3.2.0

## 3.1.0

### Patch Changes

- dca3742: WorkflowButton offers the commands the server will accept, and works inside a form.

  **`useWorkflow` / `WorkflowButton`**

  - A command gated by `module_access_keys` is now filtered by the user's module access. The hook
    only read `policies`, so a key-gated command was offered to everyone and refused with 403 on click.
  - The user's policies are read from `GET /api/policies/me`. The earlier lookup read a `policies`
    list off `/api/auth/user` / `/api/users/me`, which neither route returns, so a policy-gated
    command was hidden from the users it was granted to. That lookup remains as the fallback.
  - An administrator is offered every command, matching `usePermissions().hasModuleAccess`.
  - The default API client sends requests to the configured DaaS origin with the session token and
    scope header, like the other data hooks. The paths were fetched relative to the page, so an app
    scaffolded by the CLI needed a proxy route per path — and had none for
    `/api/workflow/transition`, so every transition answered 404. With no DaaS URL configured the
    paths stay relative.
  - A refused request reports the server's reason ("You are not authorized to perform this
    transition") instead of `HTTP error! status: 403`.

  **`FormFieldInterface`**

  - A workflow field's `readonly` / non-editable state no longer makes the button inert. Those locks
    say the column may not be edited; who may run a transition is decided by the command's gates.
    The Studio's own wizard creates the state field `readonly`, which disabled the button in forms.
    The form-level `disabled` still turns it off.
  - The button is no longer wired to the form's `onChange`. It reports the command it ran, so the
    command name ("Submit") landed in the form's edits under the state field and the next save wrote
    it over the real state.

- Updated dependencies [45feba0]
- Updated dependencies [dca3742]
  - @buildpad/types@3.1.0
  - @buildpad/utils@3.1.0
  - @buildpad/ui-interfaces@3.1.0
  - @buildpad/services@3.1.0

## 3.0.0

### Major Changes

- 60ae923: Break the ui-form → ui-interfaces → ui-collections → ui-form package cycle with a relational UI context.

  - New lib file `lib/buildpad/services/relational-ui-context.tsx` (`@buildpad/services/relational-ui-context`): `RelationalUIProvider`, `useRelationalUI`, `mergeRelationalUI`, `missingRelationalUI` and structural slot types for `CollectionForm`, `CollectionList` and `FormRenderer` (VForm). Nested providers merge; `defaults` only fill slots nothing above supplies. Also re-exported from the services barrel.
  - `ListO2M`, `ListM2M`, `ListM2A` and `JunctionItemForm` no longer import `@buildpad/ui-collections` / `@buildpad/ui-form`. They take those components from a new optional `components` prop, then the relational provider, and render each in its own Suspense boundary (new `components/ui/list-m2a/relational-slots.tsx`). With no provider they render a translated alert (`interfaces.relationalUI`, en + id) and hide the create / select / edit actions whose dialog component is missing; listing, removing and reordering still work.
  - `CollectionForm` supplies `{ CollectionForm, CollectionList (React.lazy), FormRenderer: VForm }` to the fields it renders; `VForm` supplies `{ FormRenderer: VForm }`. Both only fill slots a provider above did not choose. `collection-form` now declares `collection-list` as a registry dependency.
  - New `CollectionsRelationalProvider` (exported from `collection-form`) for standalone relational interfaces and standalone `VForm`s with relational fields. The CLI's `/content` layout template and `FormPreview`'s offline VForm use it.
  - Standalone `<ListO2M>` / `<ListM2M>` / `<ListM2A>` and plain `<VForm>`s with relational fields must now be wrapped in a provider (or given `components`) to create, select or edit related items. See docs/MIGRATION-3.0.md.
  - Monorepo: `@buildpad/ui-interfaces` drops its peer/dev dependencies on `@buildpad/ui-collections` and `@buildpad/ui-form`; the root build is utils first, then `pnpm -r build`; `packages/ui-collections/dist` is no longer committed; `pnpm graph:check` allows no package cycle.

- 5147727: VForm loads heavy interface components on demand and no longer imports the components barrel.

  - New `vform` file `components/ui/vform/components/interface-components.tsx`: `EAGER_INTERFACE_COMPONENTS` (the light controls, imported statically, each from its own file) and `LAZY_INTERFACE_COMPONENTS` (`RichTextHTML`, `RichTextMarkdown`, `InputBlockEditor`, `SelectIcon`, `Map`, `AutocompleteAPI`, `CollectionItemDropdown`, `File`, `FileImage`, `Files`, `ListO2M`, `ListM2M`, `ListM2A`, each behind `React.lazy(() => import(…))`). A form bundles only the eager table; before, `FormFieldInterface` imported `@/components/ui` and with it every installed component.
  - `FormFieldInterface` reads the interface manifest instead of its own tables: the component name comes from the new `getRenderedInterfaceEntry(type)` (an entry id or a deprecated type literal), the csv normalisation from the `csvMultiValue` flag. While a lazy component loads, the field shows a skeleton of the manifest's `fallbackHeight` in its own Suspense boundary. A `client-only` component (the block editor) is not rendered until the page has hydrated; VForm now loads `input-block-editor.tsx` directly, not the `next/dynamic` wrapper.
  - A component the tables do not name is looked up on demand in the components barrel, as before: `SystemPermissions` (which `vform` does not install) and a project's own interfaces (`my-widget` → `MyWidget`) keep rendering, and an unknown one still shows the "Interface component not found" alert. A failed component load is reported by the field's error boundary.
  - `FormGroupField` imports the three group interfaces from their own files.
  - `@buildpad/utils` exports `getRenderedInterfaceEntry` (also from the consumer utils barrel).
  - Monorepo: `@buildpad/ui-interfaces` gains the subpath exports `./input-hash`, `./select-dropdown-m2o`, `./select-multiple-dropdown` and `./select-multiple-checkbox-tree`, so each interface can be imported by the path its registry component installs under.

  How stored records render does not change: every interface id resolves to the same component with the same props. Tests that render a lazy interface through VForm must now wait for it (`findBy…`). Upgrade the whole project (`buildpad upgrade`) with the 3.0 CLI; see docs/MIGRATION-3.0.md.

### Patch Changes

- Updated dependencies [bf82134]
- Updated dependencies [dbbf3e1]
- Updated dependencies [37df067]
- Updated dependencies [9544e24]
- Updated dependencies [eddcba0]
- Updated dependencies [443b901]
- Updated dependencies [60ae923]
- Updated dependencies [b4030ca]
- Updated dependencies [cdb8c96]
- Updated dependencies [3fd3c13]
- Updated dependencies [5147727]
- Updated dependencies [fdef931]
- Updated dependencies [42ab7ff]
  - @buildpad/ui-interfaces@3.0.0
  - @buildpad/utils@3.0.0
  - @buildpad/services@3.0.0
  - @buildpad/types@3.0.0

## 2.6.0

### Patch Changes

- Updated dependencies [aa26d2b]
  - @buildpad/utils@2.6.0
  - @buildpad/ui-interfaces@2.6.0
  - @buildpad/services@2.6.0
  - @buildpad/types@2.6.0

## 2.5.0

### Minor Changes

- 43ab7af: VForm: hand each field interface a `data-testid` of `field-<fieldName>`.

  The container never passed one, so `getByTestId('field-password')` and friends found nothing in a consuming app's end-to-end suite, even though several interfaces already accept the prop and derive sub-ids from it, such as `field-token-generate` and `field-token-container`. The testid is declared after the `meta.options` spread, so an admin-authored `data-testid` option cannot take the container's place — the same ordering `aria-label` already relies on.

  Every field interface renders it, the eight that used to drop it included — see the `@buildpad/ui-interfaces` entry in this release. `InputHash` and `SystemToken` also derive their sub-ids from it.

  Note that `field-<fieldName>` describes a field, not one element: the same field name rendered twice at once, such as a nested form in a drawer above its parent form, produces the id twice. Scope the query to the form under test.

### Patch Changes

- Updated dependencies [2b7a1fc]
- Updated dependencies [30d02ce]
- Updated dependencies [8b6d4c8]
  - @buildpad/ui-interfaces@2.5.0
  - @buildpad/services@2.5.0
  - @buildpad/types@2.5.0
  - @buildpad/utils@2.5.0

## 2.4.0

### Minor Changes

- eec0a9e: Fix the bugs and code smells reported by a SonarQube scan.

  Most of the changes are refactors with no change in behavior: unused imports, variables and callbacks removed; `Number.parseInt`/`Number.isNaN`, `RegExp#exec`, `Set` lookups and `??=` used where they apply; `node:` imports for Node built-ins (including the CLI's `lib/oauth/pkce.ts` template); and the two most complex functions, the MCP server's tool dispatcher and the CLI's `upgrade`, split into smaller functions. The changes you can see:

  - **`generateToken`** (`@buildpad/ui-users`) throws when `crypto.getRandomValues` is unavailable, instead of falling back to the predictable `Math.random()`.
  - **Keyboard access:** the header context-menu items in `CollectionList`, and the inline "all / none" and "reset" links in `SystemPermissions`, now respond to Enter and Space.
  - **Editable rows keep their input:** removing a scope-pattern row in `RoleDetail` or a condition row in `ConditionsEditor` no longer moves the cursor into another row's field.
  - **No more `[object Object]`:** an object value renders as JSON in `CollectionList`'s choice, uuid and collection-item-dropdown cells and in `formatFieldValue`. `ListM2M` builds no item link for an object key, `ListO2M` substitutes `null` for an object in a filter template, and `AutocompleteAPI` no longer gives every result the same value when `textPath` or `valuePath` resolves to an object.
  - **Sorting:** the `Tags` interface sorts alphabetically with `localeCompare`, so mixed-case and accented tags sort correctly.
  - **Relation hooks** use `isExistingItem` instead of the deprecated `isValidPrimaryKey`.
  - **Errors:** three failure paths log the caught error before they show their failure message.
  - **MCP server:** importing the module no longer starts the stdio server (`node dist/index.js` still does), and the tool handler is exported as `handleCallToolRequest`.

  Also adds tests, and `test:coverage` scripts with lcov output for SonarQube.

### Patch Changes

- Updated dependencies [f9bc63d]
- Updated dependencies [eec0a9e]
- Updated dependencies [0baae00]
  - @buildpad/ui-interfaces@2.4.0
  - @buildpad/services@2.4.0
  - @buildpad/types@2.4.0
  - @buildpad/utils@2.4.0

## 2.3.0

### Minor Changes

- b799724: Internationalization, phase 2.

  **Component i18n core** (`@buildpad/utils` → `lib/buildpad/i18n/*`, `@buildpad/services`, `@buildpad/hooks`): one `BuildpadTranslations` dictionary shape with English defaults and a bundled `id` catalog, `mergeTranslations` / `interpolate` / `formatCount` (Intl.PluralRules) helpers, and `BuildpadI18nProvider` + `useBuildpadI18n()` / `useBuildpadTranslations()` for locale, direction, pinned-time-zone `formatDate`, `formatNumber` and dictionary lookup. Without a provider every component keeps its English defaults and browser formatting, so existing consumers are untouched. Precedence is component prop > provider dictionary > defaults. `ListM2M`'s `translations` module now re-exports the shared `interfaces.listM2M` namespace (same API).

  **CLI shell — every scaffolded app is locale-ready** (`@buildpad/cli`): a new `i18n` lib module (`lib/i18n/*`: locale config, Accept-Language negotiation, server-loaded dictionaries, an app `I18nProvider` that also mounts `BuildpadI18nProvider`, `useLocaleRouter()` / `useSwitchLocale()`, content-translation query helpers, `components/LanguageSwitcher.tsx`). The root layout moves to `app/[lang]/layout.tsx` (`generateStaticParams`, `notFound()` for unknown locales, `<html lang dir>`, `DirectionProvider`); every page/layout entry of `api-routes`, `content-routes`, `files-routes`, `users-routes`, `forms-routes` and `scope-routes` is retargeted under `app/[lang]/`; `middleware.ts` redirects unprefixed requests to the negotiated locale before refreshing the session; `lib/supabase/middleware.ts` gates routes with the prefix stripped; the login page, app shell (`localeHref`, `stripLocale`, dictionary `labelKey`s, a built-in `LanguageSwitcher` and a `headerActions` slot) and all route pages use the dictionary and the locale-aware router. `app/api/auth/user` gains a field-restricted `PATCH` (language, theme, first_name, last_name, avatar) proxying DaaS `/users/me`, which is what the `LanguageSwitcher` uses to remember a locale choice across devices. `buildpad init|bootstrap --locales en,id [--default-locale en]` configures locales; `buildpad migrate i18n` moves an existing app onto `app/[lang]`; `upgrade` installs lib-module dependencies a release introduces; `validate` flags a duplicate root layout or a missing i18n module.

  **Every package reads its strings from the shared dictionary** (`ui-form`, `ui-table`, `ui-collections`, `ui-interfaces`, `ui-files`, `ui-users`, `ui-forms`, and the relation hooks in `@buildpad/hooks`): ~1,700 user-facing literals moved into `lib/buildpad/i18n/namespaces/*` with English defaults and a complete Bahasa Indonesia catalog. English output is unchanged; mount `BuildpadI18nProvider` (the CLI's `I18nProvider` does it) to render another locale. Main components gained a `translations` prop for per-instance overrides (VForm, VTable, CollectionList, CollectionForm, FileManager, UsersManager, FormBuilder, Upload, ListM2M/O2M/M2A, …); existing text props (`loadingText`, `noItemsText`, ListM2M `translations`) keep precedence. Dates and numbers shown by these components go through the provider's `formatDate`/`formatNumber` (browser locale and zone without a provider, pinned zone with one) — two visible differences: item counts are digit-grouped for the locale (`1,234 items`), and a cell holding an invalid date renders empty instead of "Invalid Date". The `DateTime` interface loads dayjs locale data on demand and localises its calendar. Storybook has a Locale toolbar (`en`, `id`, `ar` for RTL). `InterfaceErrorBoundary` is now a function-component wrapper around the class (same JSX usage). The ESLint rule `buildpad/no-untranslated-literal` guards the migrated packages. A dictionary slot counts as a plural entry only when every key is a CLDR category, so overriding `interfaces.selectRadio.other` no longer drops that namespace's sibling strings.

### Patch Changes

- Updated dependencies [b799724]
  - @buildpad/utils@2.3.0
  - @buildpad/services@2.3.0
  - @buildpad/ui-interfaces@2.3.0
  - @buildpad/types@2.3.0

## 2.2.0

### Patch Changes

- @buildpad/ui-interfaces@2.2.0
- @buildpad/services@2.2.0
- @buildpad/types@2.2.0
- @buildpad/utils@2.2.0

## 2.1.0

### Patch Changes

- @buildpad/ui-interfaces@2.1.0
- @buildpad/services@2.1.0
- @buildpad/types@2.1.0
- @buildpad/utils@2.1.0

## 2.0.0

### Patch Changes

- @buildpad/services@2.0.0
- @buildpad/types@2.0.0
- @buildpad/ui-interfaces@2.0.0
- @buildpad/utils@2.0.0

## 1.11.1

### Patch Changes

- 6d724ee: Selection quick-wins across Radio, CheckboxTree, Icon, MultiDropdown, Checkbox, and the form pipeline.

  - SelectMultipleCheckboxTree: search queries containing regex special characters no longer crash the field; label ids use useId() instead of Math.random() (SSR hydration); per-node disabled flag.
  - SelectMultipleCheckbox: per-option disabled flag; the allowOther swatch detects hex/rgb/hsl colors and styles via color-mix instead of producing invalid var(--mantine-color-...) names.
  - SelectMultipleDropdown: clearable is no longer gated behind allowNone; the selection-order sort copies Mantine's array instead of mutating it; aria-label is forwardable.
  - SelectRadio: the "Other" option stays checked while its input is open before any text is typed; aria-label is forwardable.
  - SelectIcon: formatTitle/renderIcon guard non-string values instead of throwing; aria-label forwarded to the trigger when no visible label is set.
  - FormFieldInterface forwards readonly state as the camelCase readOnly prop the interfaces actually consume.

- c67c651: CollectionForm: seed create-mode form data from each field's own schema `default_value`, and parse that default properly.

  Create mode only ever seeded initial form data from the `defaultValues` prop and permission presets, so a field's column-level default (e.g. `status DEFAULT 'active'`) never reached the create payload — the database applied it server-side instead, and nothing the user saw reflected it. It is now seeded from the field's own schema.

  **Precedence.** The schema default is the _weakest_ signal and is merged last, underneath both a permission preset and an explicit `defaultValues` prop. Presets are how a role forces a value on create (`status`, `owner`, `tenant_id`), so a column default must never beat one.

  **Only fields the user can write and can see are seeded.** Everything in `formData` is sent on create, so seeding a field outside the role's write permission would put that field in the payload for the role to be rejected on, and seeding a condition-hidden field would persist a value the user was never shown. Write permission is checked in its own right rather than via the `meta.readonly` flag alone, because a form definition's per-field config is overlaid afterwards and can reset `readonly` to false.

  **Reuse.** The seeding calls the shared `getDefaultValuesFromFields`, which moves to `@buildpad/utils` beside the parser it wraps; `@buildpad/ui-form` re-exports it under the same name for its existing consumers. VForm already derived the same map for display, so keeping a second copy in CollectionForm meant the value the form showed and the value it submitted came from two rules that could drift.

  **`handleFormUpdate` replaces rather than merges.** VForm always emits the complete model, including when it drops a key because the value returned to the field's initial/default. Merging kept the dropped key at its stale value, so re-selecting a field's own default visibly snapped the control back to the previous choice and submitted that instead. This became reachable precisely because the cast fix below makes the parsed default compare equal to what the user picked.

  `getFieldDefault` is rewritten around an actual SQL-literal parse instead of substring tests, fixing a set of defects that this seeding would otherwise have written to rows:

  - **Cast suffixes.** Postgres appends the column type to a literal default, and the type name is not just words: it carries length/precision (`character varying(255)`, `numeric(10,2)`), array dimensions (`text[]`), schema qualification (`public.status_enum`), quoted identifiers (`"OrderStatus"`) and multi-word spellings, and casts can chain. Everything the old `[\w\s]` match missed was returned as raw SQL text.
  - **Parentheses.** The generated-default guard tested for a bare `(` anywhere, which discarded every parameterized cast _and_ every ordinary literal whose text contains a parenthesis (`'Acme (US)'`). It now recognises a function call as an identifier followed by `(`, and a quoted literal is read first so a parenthesis inside the text is never syntax.
  - **Keyword defaults.** `CURRENT_DATE`, `CURRENT_USER`, `LOCALTIMESTAMP`, lower-cased `current_timestamp` and `NULL` carry no parentheses, so nothing caught them and they were returned as literal strings. They are generated defaults and now yield `undefined`.
  - **Quote escaping.** `''` is SQL's escape for an embedded quote; `'It''s'` returned `It''s`.
  - **Falsy defaults.** Only `null`/`undefined` mean "no default" — `0`, `false` and `''` are real defaults that a falsy test dropped, so a column defaulting to `false` behaved differently from its sibling defaulting to `true`.
  - **Already-parsed defaults.** `default_value` is typed `unknown`; some backends return it parsed. `String()` turned `{}` into `"[object Object]"` and `[]` into the number `0`.
  - **Type-directed parsing.** The parse now consults the field's declared type instead of guessing from the shape of the text: a `json`/`jsonb` default is parsed into a value rather than left as the string `"{}"`, a numeric column yields a number even when the literal is quoted (`'-1'::integer`), and a string column keeps its string — `'007'` stayed `007` instead of becoming `7`. An integer beyond the safe range is left as text rather than silently shifted.

  `FormField` and `FormFieldInterface` route the column default through the same parser instead of handing the raw SQL text to the rendered control.

- 50a4057: Concealed and hashed fields: one contract, and the three states told apart correctly.

  DaaS never returns a stored secret. Its read transformer sends a run of asterisks when a value exists, `null` when the column is empty, and omits write-only columns entirely — three states the UI has to distinguish. That rule was re-derived in four places with three different spellings (`/^\*+$/` twice, a truthy-length test that could not tell a mask from a real password, and a hardcoded ten-character literal), so `@buildpad/utils` now owns it: `CONCEALED_PLACEHOLDER`, `isConcealedValue`, `isConcealedField` and `concealingInterface`. The mask is a display only; nothing compares against its width, which the server chooses.

  **`FormFieldInterface`** decides the whole thing in one place, from the field, the resolved interface and the primary key it already receives:

  - An explicit `null` from a `conceal` field passes through. The server distinguishes its own empty state, so re-masking a just-cleared token stranded it as "still set" forever — that is the bug this change set out to fix.
  - A `hash` field keeps its mask on `null`. That path is not the server's: a hash column is never round-tripped on read, so the only producer of `null` is the leaf itself when the user types and then erases. Treating it as "no credential" flipped the padlock open and told the operator the account had no password while the stored hash was untouched.
  - A record that does not exist yet gets no mask. Create forms were showing a closed padlock and "Value securely stored", and users saved accounts with no credential at all.
  - A secret field rendered by a text interface gets no mask either, and is normalised back to `null` rather than `undefined` — a literal row of asterisks in a text box is something the user can submit as their password.

  **`FormField`** forwards the omitted signal for secret fields, and does so _ahead_ of the column default. A DDL default on a secret column is not the secret: taking that branch first rendered the literal default as "Value securely stored" and would have submitted it as the credential.

  **`InputHash`** resets its local value when the incoming value is the mask, not only on `null`/`undefined`. The mask is the steady state for a stored credential, so the old condition could never fire for the case it existed to handle — typed plaintext survived Discard, stayed visible, and was re-submitted on the next save. `isHashed` is also now a string test, so a non-string value cannot silently report "no credential stored".

  **`SystemToken`** accepts and forwards `aria-label`. `FormField` renders the visible label itself and withholds `label` from the leaf, so without this the token input had no accessible name at all — an axe `label` failure on the one field this work is about. Its empty-state placeholder no longer names the Generate control when that control is hidden (disabled or read-only), and says "No token set" instead of rendering a blank box. Clearing a token after generating one now also clears the fresh-token flag, which otherwise left the credential input as `type="text"`.

  **`CollectionForm`** drops concealed values from a Save-as-Copy payload. `formData` holds the server's mask verbatim, so copying a row wrote the literal asterisks into the new row's secret column — a guessable static token, or a password hashed from `**********`.

  The accessible name is now declared _after_ the `meta.options` spread, alongside the lock props, because admin-authored options JSON reaches the leaf unfiltered and an `aria-label` key in it silently erased the name.

  The per-field `data-testid` broadcast is not included. `FormField` already emits `data-field={field.field}` on every field wrapper and the Playwright suite already selects on it, so it duplicated a working hook; being derived from the field name alone it was also not unique once a nested `CollectionForm` was open (ListO2M, ListM2M, and JunctionItemForm which mounts two forms at once). Sub-element ids can be scoped within `[data-field]`.

  Registry: the `vform` component now declares `input-hash` and `system-token`, which `FormFieldInterface` maps but which were missing from its 35 interface dependencies, so `buildpad add vform` produced a form that fell through to "Interface component not found" for both. `input-hash` and `system-token` declare their new `utils` dependency.

- 08127f0: Separate readonly from disabled across the form pipeline (S2.6).

  Readonly and disabled are visually and semantically distinct — readonly means the value is visible but not editable and the control stays focusable and un-greyed; disabled means greyed out and inert. The form pipeline conflated the two, and untangling it needed changes at three layers:

  **`FormField`** computed `isDisabled = disabled || isFieldReadOnly(field, ...)` and passed the result down as `disabled`. Everything `isFieldReadOnly()` reports — `meta.readonly`, auto-increment columns, auto-generated UUID primary keys, generated defaults — is semantically read-only, not disabled, so a readonly field reached the interface as `disabled=true`/`readOnly=false`. That is now routed to `readonly` instead, which is what actually fixes the reported symptom.

  **`FormFieldInterface`** no longer sets `disabled` for a merely-readonly field. It also now suppresses `onChange` for readonly (not just `nonEditable`), drops `required` and `autofocus` on a locked field, and re-asserts the `onChange`/`disabled`/`readOnly` trio _after_ the `meta.options` spread so admin-authored options JSON cannot unlock a locked control. `nonEditable` remains stronger and still sets both.

  **`@buildpad/ui-interfaces`** — because `disabled` is no longer set for readonly fields, each leaf has to honour `readOnly` itself, and many did not. Fixed across `input`, `input-hash`, `input-code`, `file`, `file-image`, `files`, `select-radio`, `select-icon`, `select-multiple-checkbox`, `select-multiple-checkbox-tree`, `select-multiple-dropdown`, `tags`, `color`, `rich-text-html`, `rich-text-md`, `system-token`, `system-permissions`, `workflow-button` and `list-m2a`. Two distinct causes: several leaves had no read-only concept at all, and `input`, `input-hash`, `file`, `file-image` and `files` declared the prop in lowercase (`readonly`) while the form container passes camelCase (`readOnly`), so their existing read-only code was unreachable. Those five now accept either casing. `list-m2a` accepted `readOnly` and discarded it; it now uses the same `isEffectivelyDisabled` flag as `list-m2m` and `list-o2m`.

  Without the leaf changes, dropping `disabled` would have made readonly fields fully editable — including `input-hash` (a stored credential) and `system-token` (a live API token).

- d5c9eee: Autofocus works end to end, and `Input`'s numeric branch stops losing values.

  `FormFieldInterface` forwards `autofocus` to every leaf, but `Input` destructured it only as `_autofocus` and discarded it, so the field never received focus on mount. Wiring it up exposed the rest of the path, which is fixed here too.

  **`Input`** now applies it as Mantine's `autoFocus`, accepting both spellings (`autofocus` from the form pipeline, `autoFocus` for a direct consumer) and comparing strictly — `meta.options` is unvalidated admin JSON, and a truthy string like `"false"` was turning focus on. It is declared _after_ the rest spread, so an `autoFocus` key in that JSON can no longer override or erase the container's decision. The control also carries `data-autofocus` when focused: Mantine's focus trap fires from a `setTimeout` after React's mount focus and targets that marker, so without it the trap pulled focus to the modal close button and the feature was dead inside the O2M/M2M drawers, which is where nested create forms actually live.

  **`FormFieldInterface`** moves `autofocus` and `required` below the `meta.options` spread, alongside the lock props. Both sat above it, so an admin-authored `autofocus: true` on a readonly field defeated "never steal initial focus into a field that cannot be edited" — and a readonly input is still focusable.

  **`VForm`** resolves the field _key_ to focus rather than an index. The old predicate (`!meta.readonly`) was much weaker than the rule enforced downstream by `isFieldReadOnly`, ignored permission-readonly fields, and counted dividers, notices and group headers — so on the commonest schema shape, an auto-increment `id` first, index 0 won, `FormFieldInterface` then zeroed the flag, and nothing in the form was focused. Resolving to a key also lets the group branch forward it, so a form whose fields live inside a section can focus at all; `FormGroupField` passes it to its children.

  **`CollectionForm`** no longer drives VForm's `loading` with `saving`. VForm renders a skeleton while loading, which unmounted every field and remounted them when the save resolved — re-firing mount-time focus and scrolling the user back to that field. `disabled` already blocks input during a save.

  **`Textarea`** accepts `aria-label`, `maxLength` and `autofocus`. It declared none of them and has no rest spread, and since the container renders the visible label itself and withholds `label` from the leaf, every long-text field shipped with no programmatic accessible name at all — an axe `label` violation, and unreachable by role or label queries. Its `max_length` was also silently unenforced.

  Fixed in `Input` while wiring the above, all in the block or object the change touches:

  - The numeric branch passed `undefined` for any non-`number` value. Postgres returns `numeric` and `bigint` as strings, so a stored price rendered as an empty box and saving the untouched form wrote that blank back — and `undefined` puts Mantine's `useUncontrolled` into uncontrolled mode, after which discard and post-save refetch could never correct the field again. The value is now always controlled, and a numeric string passes through intact so trailing zeros such as `10.50` survive.
  - Emptying a number field emitted `""`, which PATCHed a nullable numeric column with an empty string instead of `null`.
  - `trim` and `slug` ran on every keystroke, rewriting the value before the next character arrived: a trimmed field could never contain `"John Doe"` and a slug field could never reach `"hello-w"`. They now run on blur.
  - `clear` overrode the right section that `NumberInput` uses for its increment/decrement controls, removing them and the arrow-key affordance; and `iconRight || clearButton` meant a field with both rendered no clear button. A numeric field is cleared by emptying it, and the text branches now render both.
  - The clear button was gated on a truthy value, so a numeric field holding `0` never offered one.
  - `maxLength` reached `NumberInput`, where it caps the rendered string including thousands separators — a schema limit of 5 allowed only four digits.
  - `collection` and `field` were forwarded to the DOM as real attributes; they are now discarded like the other container metadata, which is what that block exists to do.

- 4026571: Multi-select interfaces on csv-stored fields no longer receive raw comma-strings.

  The three multi-select interfaces are registered for both json (array) and csv (comma-string) storage, but the leaves are array-only — a csv field delivered a raw string into array logic (substring-match reads, character-spread corruption on toggle, TypeErrors on .filter/.map). FormFieldInterface now normalizes once in the pipeline: csv strings are split to arrays on the way in, and leaf-emitted arrays are joined back to comma-strings on the way out — including for fields whose backend reports the physical column type (e.g. text) instead of csv, detected by observing string storage. Known residual: an empty csv-as-text field has nothing to observe, so its first-ever write emits an array.

  Also bootstraps jest for @buildpad/ui-form (config, script, devDependencies) — this package had no test infrastructure at all.

- Updated dependencies [585362e]
- Updated dependencies [6d724ee]
- Updated dependencies [89f532b]
- Updated dependencies [565448a]
- Updated dependencies [c67c651]
- Updated dependencies [b8b5344]
- Updated dependencies [a22729a]
- Updated dependencies [ddbc1bd]
- Updated dependencies [50a4057]
- Updated dependencies [08127f0]
- Updated dependencies [d5c9eee]
- Updated dependencies [577eda9]
- Updated dependencies [c6baa06]
- Updated dependencies [27a2515]
- Updated dependencies [6375036]
- Updated dependencies [2b8413c]
- Updated dependencies [0408b2c]
- Updated dependencies [12f823c]
- Updated dependencies [594c277]
- Updated dependencies [2be8218]
- Updated dependencies [1226ec5]
- Updated dependencies [1bf1731]
- Updated dependencies [46afe83]
- Updated dependencies [5056ef3]
- Updated dependencies [7b415ad]
- Updated dependencies [1523349]
- Updated dependencies [ad9c415]
- Updated dependencies [1f2bcff]
- Updated dependencies [925e201]
- Updated dependencies [4a31fb5]
- Updated dependencies [24ebfc2]
- Updated dependencies [0ad17fc]
- Updated dependencies [432125d]
- Updated dependencies [2f6ad88]
- Updated dependencies [4becd38]
- Updated dependencies [5802243]
- Updated dependencies [4355c8e]
- Updated dependencies [79c22f7]
- Updated dependencies [af56a74]
- Updated dependencies [eb662e3]
- Updated dependencies [ee5bbd6]
- Updated dependencies [4aad6ac]
- Updated dependencies [a5478f4]
- Updated dependencies [e078a74]
- Updated dependencies [4355f4d]
  - @buildpad/ui-interfaces@1.11.1
  - @buildpad/utils@1.11.1
  - @buildpad/services@1.11.1
  - @buildpad/types@1.11.1

## 1.10.0

### Patch Changes

- Updated dependencies [4976915]
- Updated dependencies [2e6bee7]
- Updated dependencies [5981327]
  - @buildpad/ui-interfaces@1.10.0
  - @buildpad/types@1.10.0
  - @buildpad/services@1.10.0
  - @buildpad/utils@1.10.0

## 1.9.3

### Patch Changes

- @buildpad/ui-interfaces@1.9.3
- @buildpad/services@1.9.3
- @buildpad/types@1.9.3
- @buildpad/utils@1.9.3

## 1.9.2

### Patch Changes

- Updated dependencies [0a7e18d]
  - @buildpad/ui-interfaces@1.9.2
  - @buildpad/services@1.9.2
  - @buildpad/types@1.9.2
  - @buildpad/utils@1.9.2

## 1.9.1

### Patch Changes

- Updated dependencies [a453388]
  - @buildpad/ui-interfaces@1.9.1
  - @buildpad/services@1.9.1
  - @buildpad/types@1.9.1
  - @buildpad/utils@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [5bf4320]
  - @buildpad/ui-interfaces@1.9.0
  - @buildpad/services@1.9.0
  - @buildpad/types@1.9.0
  - @buildpad/utils@1.9.0

## 1.8.1

### Patch Changes

- @buildpad/services@1.8.1
- @buildpad/types@1.8.1
- @buildpad/ui-interfaces@1.8.1
- @buildpad/utils@1.8.1

## 1.8.0

### Patch Changes

- Updated dependencies [5c1000a]
  - @buildpad/ui-interfaces@1.8.0
  - @buildpad/services@1.8.0
  - @buildpad/types@1.8.0
  - @buildpad/utils@1.8.0

## 1.7.0

### Patch Changes

- Updated dependencies [6db435b]
- Updated dependencies [90dc795]
- Updated dependencies [e563c73]
  - @buildpad/ui-interfaces@1.8.0
  - @buildpad/types@1.8.0
  - @buildpad/services@1.8.0
  - @buildpad/utils@1.8.0

## 1.6.0

### Patch Changes

- @buildpad/services@1.6.0
- @buildpad/types@1.6.0
- @buildpad/ui-interfaces@1.6.0
- @buildpad/utils@1.6.0

## 1.5.0

### Patch Changes

- @buildpad/ui-interfaces@1.5.0
- @buildpad/services@1.5.0
- @buildpad/types@1.5.0
- @buildpad/utils@1.5.0

## 1.4.1

### Patch Changes

- Updated dependencies
  - @buildpad/services@1.4.1
  - @buildpad/ui-interfaces@1.4.1
  - @buildpad/types@1.4.1
  - @buildpad/utils@1.4.1

## 1.4.0

### Patch Changes

- Released in lockstep; no functional changes.

## 1.3.1

### Patch Changes

- Released in lockstep; no functional changes.

## 1.3.0

### Patch Changes

- Released in lockstep; no functional changes.

## 1.2.0

### Patch Changes

- Styling refinements in `VForm`.

## 1.1.0

### Minor Changes

- **Version realignment to 1.x.** Consumer manifests written before per-package versioning recorded component versions as `1.0.0`, while packages were versioned `0.1.x`–`0.2.0` — so `npx buildpad outdated` could never detect updates (`1.0.0 >= 0.2.0`). All packages now release in lockstep from `1.1.0` so the upgrade mechanism works for every existing install.

## 0.2.0

### Patch Changes

- Established per-package semver baseline. This package now carries its own independent version tracked via Changesets. Future releases will record component-level changes here so `npx buildpad outdated` and `npx buildpad changelog` can surface the relevant diff.

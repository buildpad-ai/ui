# @buildpad/ui-interfaces

## 3.13.0

### Minor Changes

- 4769c35: `File`, `FileImage`, `Files` and `WorkflowButton` take an `error` and show it under the field. `VForm` no longer draws its own copy of a field's message, so without this a refused file field was named in the summary but never said why. A custom interface used in a form has to show its `error` prop too.
- 4bf0e5b: Form builder: new field types and a submission view that is editable or read-only by the user's rights. Additive; existing `fb_definitions` render as before.

  - **Field types** (`kind` on a field config): `decimal`, `phone` (regex validation), `repeater` (repeating group: rows of child fields saved as a list in the extras JSON, new `Repeater` interface), `instruction` and `divider` (display-only, store nothing). Helpers `createFormElement`, `isDisplayElement`, `validateRepeaterRows` in `@buildpad/utils`.
  - **Edit by permission**: `DynamicForm access="auto"` shows an existing submission from its version, editable or read-only (per field) according to the user's rights, from the Engine's per-item rights endpoint (`GET /api/permissions/me/:collection/:id`); only on a backend without that endpoint is it worked out in the browser from `/permissions/me` (`rightsFromAccess`). `resolveItemRights` overrides both. Only ever narrows access.

- d533605: Form builder: close the gaps found against the SG Enable requests. Additive; existing forms render and publish as before on a backend without the new Engine endpoints.

  - **Effective rights from the Engine (FB-12)**: `DynamicForm access="auto"` asks `GET /api/permissions/me/:collection/:id` per item and per field (`fetchItemRights`). The browser computation from `/permissions/me` (`rightsFromAccess`) is used only when the endpoint is absent (404 without an Engine error code, or 405).
  - **Atomic publish (FB-11)**: with permission by state, `useFormVersions().publish` replaces the form's managed permission set `form:<form_key>` and creates the `fb_form_versions` row in one call, `POST /api/permissions/sets/{set_key}/apply`. Without that endpoint it falls back to the per-rule `/api/permissions` calls and returns a `non_atomic_permissions` warning, which the builder shows. `publish` also returns `atomic` and `warnings`.
  - **Email and phone (FB-02)**: new `email` form element (`EMAIL_PATTERN`); the phone's pattern is configurable in its settings (default, E.164 preset `E164_PHONE_PATTERN`, or any regular expression), with an error message for both.
  - **File limits (FB-04)**: `file_limits` (`accept`, `max_size`, `max_files`) on a file field config, edited in the field settings and passed to the `file` / `files` / `file-image` interfaces as `accept`, `maxSize`, `maxFiles`. `Upload` and `Files` refuse files outside them before upload (`checkFileLimits`).
  - **Standard collections (FB-08)**: `ensureFormCollections()` in `@buildpad/services` creates the missing standard submission collection (`fb_submissions`), `fb_form_versions` and `fb_submission_drafts`, and returns the SQL for the unique index on `fb_form_versions (form_key, version)`; the specs are in `@buildpad/utils`.
  - **Server-side validation errors (FB-09)**: a save refused with 400 `FIELD_VALIDATION_FAILED` shows each field named in `extensions.fields` next to that field (`fieldValidationErrors`).

- 4f6f1f1: File fields (FB-04): the field-interface mapper now passes `maxSize`/`maxFiles` to the `files` interface (and `maxSize` to `file-image`), so the size limit of `file_limits` is enforced before upload. `file_limits.library` (`all` | `related` | `none`, set in the FormBuilder field settings) controls Add Existing: `related` gives `Files` `libraryScope="related"` (only the user's uploads and files attached to records of the field they can read, no folder browsing), `none` hides Add Existing.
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

- 30d34eb: Upstream the Engine workflow and cron surfaces first built in a Studio copy, so `buildpad add --overwrite` keeps them. All additive; nothing changes for a DaaS backend or for a workflow that does not use them.

  - **Workflows (Engine only)**: published versions and the Publish dialog (`WorkflowVersionsCard`, `WorkflowPublishModal`), per-state timers and owning role (`WorkflowTimingCard`, `WorkflowStateEngineFields`), the instance's commands, assignee and timers (`WorkflowInstanceCommandsCard`, `WorkflowInstanceAssigneeCard`, `WorkflowInstanceTimersCard`), `WorkflowInbox` and `WorkflowCalendarsManager`; remark on a command. The Assign picker lists members of the owning role only, searched on the server. New `useWorkflowCalendars` hook, inbox/claim/release/assign/versions methods on `useWorkflowInstances` / `useWorkflowDefinitions`, types in `@buildpad/types`, helpers in `@buildpad/utils` (`workflow-engine`) and the `workflowsEngine` i18n namespace.
  - **Cron**: `CronManagedBadge`; a system-managed job (`managed_by`) offers only Run Now and clone.
  - **SystemToken**: opt-in `kindChoice` / `SystemTokenKindProvider` (Data API or MCP token) and the `systemTokenKind` helpers.
  - **CollectionForm**: optional `transformChanges` to shape the fields a save writes.

### Patch Changes

- 62db628: Raise axios to 1.21 or later (GHSA-6746-99mh-37fc, an uncaught exception in fetch signal cleanup), used by the autocomplete input. A project that installed `autocomplete-api` should update its own `axios` too.
- 3f4bb15: Timestamp fields (`timestamp with time zone`, no interface) show date and local time instead of a mis-parsed time only; the DateTime interface parses zoned ISO values as instants. The workflow instance assignment card shows the owning scope as a path of scope names (raw URI as tooltip).
- Updated dependencies [4bf0e5b]
- Updated dependencies [d533605]
- Updated dependencies [ce7e5dd]
- Updated dependencies [826283d]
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
- Updated dependencies [8f154eb]
- Updated dependencies [30d34eb]
  - @buildpad/types@3.13.0
  - @buildpad/utils@3.13.0
  - @buildpad/services@3.13.0
  - @buildpad/hooks@3.13.0

## 3.12.0

### Patch Changes

- 3b5c4c1: Raise DOMPurify to 3.5 (GHSA SAFE_FOR_TEMPLATES bypass via nested `<form>`, fixed in 3.5.0), used by the block editor and map inputs to sanitize HTML.
- Updated dependencies [edd6248]
  - @buildpad/services@3.12.0
  - @buildpad/hooks@3.12.0
  - @buildpad/types@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/hooks@3.11.0
- @buildpad/services@3.11.0
- @buildpad/types@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/hooks@3.10.0
- @buildpad/services@3.10.0
- @buildpad/types@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/hooks@3.9.0
- @buildpad/services@3.9.0
- @buildpad/types@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0
  - @buildpad/hooks@3.8.0
  - @buildpad/types@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/hooks@3.7.0
  - @buildpad/services@3.7.0
  - @buildpad/types@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [4b2e73f]
  - @buildpad/utils@3.6.0
  - @buildpad/hooks@3.6.0
  - @buildpad/services@3.6.0
  - @buildpad/types@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/hooks@3.5.2
- @buildpad/services@3.5.2
- @buildpad/types@3.5.2
- @buildpad/utils@3.5.2

## 3.5.1

### Patch Changes

- Updated dependencies [138dd01]
  - @buildpad/types@3.5.1
  - @buildpad/utils@3.5.1
  - @buildpad/services@3.5.1
  - @buildpad/hooks@3.5.1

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

- 69db27a: RichTextHTML's bottom border is no longer clipped at the rounded corners. The editable area painted a square white background over the root's 8px-radius border; it now relies on the content wrapper's rounded background instead.
  - @buildpad/hooks@3.5.0
  - @buildpad/services@3.5.0
  - @buildpad/types@3.5.0
  - @buildpad/utils@3.5.0

## 3.4.1

### Patch Changes

- @buildpad/hooks@3.4.1
- @buildpad/services@3.4.1
- @buildpad/types@3.4.1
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
  - @buildpad/hooks@3.4.0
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
  - @buildpad/hooks@3.3.0
  - @buildpad/utils@3.3.0
  - @buildpad/types@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [1fc676e]
  - @buildpad/utils@3.2.0
  - @buildpad/hooks@3.2.0
  - @buildpad/services@3.2.0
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
  - @buildpad/types@3.1.0
  - @buildpad/hooks@3.1.0
  - @buildpad/utils@3.1.0
  - @buildpad/services@3.1.0

## 3.0.0

### Major Changes

- 37df067: `collection-form`, `collection-list`, `list-m2a`'s `JunctionItemForm` and the relation hooks read interface ids through the interface manifest's predicates instead of their own id lists. Each accepts exactly the ids it accepted before:

  - `CollectionForm` and `CollectionList`: their two copies of `NON_FLAT_RELATIONAL_SPECIALS` + `NON_FLAT_RELATIONAL_INTERFACES` became one utils helper, `isNonFlatRelationalField()` (an m2a/m2m/o2m special, or the list-o2m/list-m2m/list-m2a interfaces); the two `selfPersistingInterfaces` sets became `isSelfPersistingInterface()` (files); the alias-field presentation check became `isRenderedPresentationInterface()` (presentation-divider, presentation-notice).
  - `JunctionItemForm` keeps any `presentation-*` alias field through `isPresentationLikeInterface()`.
  - `useRelationO2M`, `useRelationM2M` and `useRelationM2A` check the field through `isRelationListInterface()` (`one-to-many` is still accepted by `useRelationO2M`).

  These files import the predicates from the utils barrel (`@/lib/buildpad/utils`), so they need the 3.0 utils lib, which the 3.0 `buildpad upgrade` brings along with them.

  The `hooks` lib module now declares `utils` in its `internalDependencies` (registry metadata only; no file moves). Its sources import `@buildpad/utils` directly, and until now `utils` was reachable only through `services`. Installing `hooks` behaves the same, because `services` already pulled `utils` in.

- 443b901: The relational missing-provider alert (`interfaces.relationalUI.missingProvider.message`, en + id) no longer tells developers to render the field inside a VForm: a plain VForm supplies only itself (the form renderer), not CollectionForm / CollectionList. It now points to CollectionForm, `CollectionsRelationalProvider` (around the field or the VForm) or the `components` prop, and names the form-renderer slot "VForm". `ListO2M`, `ListM2M` and `ListM2A` only report components for actions the field would otherwise offer (enable flags, create / select / update permissions, unique and singleton guards), so users without those permissions no longer see the alert. Docs and JSDoc now say what a VForm supplies.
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

### Minor Changes

- bf82134: Sanitize stored block-editor content before rendering it.

  `InputBlockEditor` passed a stored value straight to EditorJS, which assigns paragraph, header, quote, list, checklist and table strings to `innerHTML` without sanitizing them — its sanitizer only runs on save and paste. A value saved with `<img src=x onerror=…>` in a paragraph therefore ran script for whoever opened the item, read-only views included.

  Every string in a block's data now goes through DOMPurify, limited to the inline markup the editor's own tools produce (bold, italic, underline, inline code, links, marks, line breaks). `javascript:` links and event handlers are removed. Code blocks are left alone: they render as plain text, and markup is their content.

  The component gains a `dompurify` dependency; `buildpad add input-block-editor` and `buildpad fix` install it.

- dbbf3e1: Dependency security upgrades.

  `pnpm audit --prod` reported 125 advisories (3 critical, 58 high); it now reports none apart from one documented exception.

  - The CLI installs `@tiptap/*` ^3.31.4 (was ^3.13.0), `axios` ^1.20.0 (was ^1.6.0), `@mapbox/mapbox-gl-draw` ^1.5.2 and `dompurify` ^3.4.16 for the components that use them.
  - `@buildpad/mcp` moves to `@modelcontextprotocol/sdk` 1.x (was 0.5).
  - `maplibre-gl` stays on 5.x: its critical attribution XSS (GHSA-jrc7-96c5-q579) is fixed only in v6, which needs bundler worker setup in every app. Until then the map interface sanitizes basemap `attribution` with DOMPurify, the only way untrusted HTML reaches maplibre. `buildpad add map-with-real-map` now installs `dompurify`.

- cdb8c96: Fix three interface bugs the revived test suites caught.

  - **Tags**: pressing Enter split the typed tag on the letters E, n, t, e and r ("lowercase tag" became `low`, `cas`, `ag`). Mantine builds a regex character class from `splitChars`, and `'Enter'` was listed there as if it were a key name. Only `,` splits now; Enter still commits the tag.
  - **Color**: a color could not be typed into the hex field of a controlled form. The field was bound to `value`, which only changes on a complete, valid hex, so every keystroke was discarded. The field now keeps its own draft, re-syncs when `value` changes, and drops an unfinished draft on blur.
  - **Toggle**: with `showStateLabels`, the description and error text rendered twice.

- fdef931: The workflow button works as a form field again.

  - **Item id**: `VForm` hands every interface the record's key as `primaryKey`, but `WorkflowButton` read only `itemId`. Inside a form the button therefore got no id, treated every existing item as new, and showed the placeholder with no current state and no transitions. It now accepts `primaryKey` as well; `itemId` wins when both are given. Only the `workflow-button` component changes — `vform` is untouched.
  - **Failed transitions**: a transition the server refused (or that failed) was only logged to the console, so the button went back to the old state without a word. `useWorkflow().executeTransition` still rejects, and now also puts the failure in `errorMessage`, which the button shows. The next transition or refetch clears it. With the built-in fetch client the text is the HTTP status line (`HTTP error! status: 403`); the response body is not read yet.
  - **Instance lookup**: `useWorkflow` looked the instance up by `item_id` alone, so item 5 of one collection could show the workflow of item 5 of another. The lookup now filters by `collection` too. Lookups by `translationId` are unchanged.

### Patch Changes

- Updated dependencies [37df067]
- Updated dependencies [9544e24]
- Updated dependencies [78f5d65]
- Updated dependencies [eddcba0]
- Updated dependencies [443b901]
- Updated dependencies [60ae923]
- Updated dependencies [b4030ca]
- Updated dependencies [3fd3c13]
- Updated dependencies [5147727]
- Updated dependencies [42ab7ff]
  - @buildpad/hooks@3.0.0
  - @buildpad/utils@3.0.0
  - @buildpad/services@3.0.0
  - @buildpad/types@3.0.0

## 2.6.0

### Minor Changes

- aa26d2b: Resolve the registry's interface ids to the interfaces they name.

  `registry.json` and the DaaS `/api/interfaces` catalog name three interfaces differently from the ids the renderer resolves: `input-tags`, `input-map` and `input-map-gl`. A field saved with one of those fell through to the type-based fallback, so a `json` column configured as tags rendered as a JSON code editor, a map column did the same, and the interface's own options — presets, `allowCustom` and the rest — were dropped without a word.

  All three resolve now, through one exported table that `tests/interface-catalog.test.ts` reads as well. That test used to keep its own copy of the same list, which is how the renderer came to have no entry for `input-tags` at all.

  `Tags` also guards its initial value. A field whose array/string cast is not wired up, such as a `csv` column mid-migration, hands the interface a raw string, and `value.map` threw and took the surrounding form down with it. A non-array value now renders an empty tag list.

### Patch Changes

- Updated dependencies [aa26d2b]
  - @buildpad/utils@2.6.0
  - @buildpad/hooks@2.6.0
  - @buildpad/services@2.6.0
  - @buildpad/ui-collections@2.6.0
  - @buildpad/types@2.6.0
  - @buildpad/ui-form@2.6.0

## 2.5.0

### Minor Changes

- 2b7a1fc: CollectionItemDropdown: emit the scalar key when the target collection is fixed.

  Selecting an item always emitted a `{key, collection}` object. Written into a schema-typed foreign-key column, the database rejects it outright (`invalid input syntax for type uuid`), or a `text` column silently stores a stringified JSON blob that no foreign key can resolve. The envelope is now emitted only with `showCollectionSelect`, the polymorphic picker where the key alone is ambiguous without the collection beside it. A relation the schema already pins to one collection — the common Many-to-One case — emits the key itself, so it matches the column's storage type. `onChange`'s value type widens accordingly, to the key or the envelope.

  Behavior change for a fixed-relation field whose column already holds `{key, collection}` values: new selections store the bare key, so one column can end up holding both shapes. Both are read correctly — the interface still accepts an envelope, a JSON string, a resolved item object or a bare key, and `CollectionList` renders either — but consumer code or display templates that read `value.key` find nothing on newly saved rows.

- 30d02ce: Every field interface now renders the `data-testid` it is handed.

  VForm hands each interface a `data-testid` of `field-<fieldName>`, but eight interfaces dropped it silently: they neither declared the prop nor passed unknown props to a DOM node, so `getByTestId('field-<name>')` found nothing for a textarea, a date, a colour, or any of the select interfaces. `Textarea`, `DateTime`, `SelectDropdown`, `SelectRadio`, `SelectMultipleCheckbox`, `SelectMultipleCheckboxTree`, `SelectMultipleDropdown` and `Color` now accept it.

  Where it lands follows what a test would target: the control itself for a single-control interface (`Textarea`, `DateTime`, `SelectDropdown`, `SelectMultipleDropdown`), and the interface's own container for the composite ones (`SelectRadio`, both checkbox interfaces, `Color`), so a query can be scoped to the field and still reach every option inside it. The container also carries the id in the "no choices configured" state, so a misconfigured field can still be found.

  `SelectDropdown` keeps its own `data-testid="select-dropdown"` when nothing is handed to it, so existing selectors against a standalone dropdown still work; a testid from the form wins over it.

- 8b6d4c8: SelectDropdownM2O: apply the `filter` prop to the available-items request.

  The prop was destructured and then discarded, so a filter set in the field's options never reached the request: the dropdown, and the select modal that lists the same items, offered every row of the related collection. The filter is now sent with that request, and when a search term is active the two are combined under `_and`, so neither one overrides the other. The selected item is still loaded unfiltered, so a current value that falls outside the filter keeps rendering.

  An empty filter object counts as no filter, the way `CollectionList` already treats one, so a field whose filter builder was opened and then cleared does not put a no-op rule in every request.

### Patch Changes

- Updated dependencies [43ab7af]
  - @buildpad/ui-form@2.5.0
  - @buildpad/ui-collections@2.5.0
  - @buildpad/hooks@2.5.0
  - @buildpad/services@2.5.0
  - @buildpad/types@2.5.0
  - @buildpad/utils@2.5.0

## 2.4.0

### Minor Changes

- f9bc63d: CollectionList: add an opt-in `exactCount` prop, and use it for the relation pickers.

  The list fetch relies on the server's default `estimated` count mode, which is cheap but can report a wildly inflated total on a full first page when the table has stale or absent `ANALYZE` statistics — small, rarely-mutated collections are exactly what autovacuum's threshold skips. The server reconciles an _under_-count as soon as a page contradicts it, but an over-count on a full page is only a lower bound, so nothing corrects it until pagination reaches a short page. The visible symptom is a pager offering pages that hold nothing.

  `exactCount` (default `false`) sends `count=exact`, which makes the server return a real count with `meta.total_estimated: false` — the flag `CollectionList` already pins on. It stays off for primary collection views, where `estimated` is what keeps the component cheap.

  The "Add Existing" pickers in `ListM2M`, `ListO2M` and `ListM2A` opt in: they are always small, human-browsed modals, so a real count is worth the marginal cost.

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

- 0baae00: Remove unused declarations that failed the workspace typecheck.

  `pnpm -r typecheck` reported 41 errors, all in `ui-interfaces` sources, and CI has been failing on them: unused `React` default imports (the package builds with the automatic JSX runtime), unused Mantine/Tabler named imports, unused destructured props and hook bindings, a write-only class field, and two dead type declarations. `@editorjs/checklist`'s ambient declaration already existed but was invisible to dependents, so it is now pulled in with a reference directive.

  None of this changes behaviour — every removed binding was provably unread. The props removed from `ListM2MInterface`/`ListO2MInterface` destructures remain part of their public prop types; they were simply never used by those components.

  Note on why these were invisible: `@buildpad/ui-interfaces` publishes `"types": "./src/index.ts"`, so dependents typecheck its raw sources under _their_ compiler options. `ui-form` extends `tsconfig.base.json` (`noUnusedLocals`/`noUnusedParameters`) while `ui-interfaces`' own tsconfig does not, so the package's own `typecheck` script stays green while its dependents' fails.

- Updated dependencies [f9bc63d]
- Updated dependencies [c839db2]
- Updated dependencies [eec0a9e]
  - @buildpad/ui-collections@2.4.0
  - @buildpad/hooks@2.4.0
  - @buildpad/services@2.4.0
  - @buildpad/types@2.4.0
  - @buildpad/ui-form@2.4.0
  - @buildpad/utils@2.4.0

## 2.3.0

### Minor Changes

- b799724: Internationalization, phase 2.

  **Component i18n core** (`@buildpad/utils` → `lib/buildpad/i18n/*`, `@buildpad/services`, `@buildpad/hooks`): one `BuildpadTranslations` dictionary shape with English defaults and a bundled `id` catalog, `mergeTranslations` / `interpolate` / `formatCount` (Intl.PluralRules) helpers, and `BuildpadI18nProvider` + `useBuildpadI18n()` / `useBuildpadTranslations()` for locale, direction, pinned-time-zone `formatDate`, `formatNumber` and dictionary lookup. Without a provider every component keeps its English defaults and browser formatting, so existing consumers are untouched. Precedence is component prop > provider dictionary > defaults. `ListM2M`'s `translations` module now re-exports the shared `interfaces.listM2M` namespace (same API).

  **CLI shell — every scaffolded app is locale-ready** (`@buildpad/cli`): a new `i18n` lib module (`lib/i18n/*`: locale config, Accept-Language negotiation, server-loaded dictionaries, an app `I18nProvider` that also mounts `BuildpadI18nProvider`, `useLocaleRouter()` / `useSwitchLocale()`, content-translation query helpers, `components/LanguageSwitcher.tsx`). The root layout moves to `app/[lang]/layout.tsx` (`generateStaticParams`, `notFound()` for unknown locales, `<html lang dir>`, `DirectionProvider`); every page/layout entry of `api-routes`, `content-routes`, `files-routes`, `users-routes`, `forms-routes` and `scope-routes` is retargeted under `app/[lang]/`; `middleware.ts` redirects unprefixed requests to the negotiated locale before refreshing the session; `lib/supabase/middleware.ts` gates routes with the prefix stripped; the login page, app shell (`localeHref`, `stripLocale`, dictionary `labelKey`s, a built-in `LanguageSwitcher` and a `headerActions` slot) and all route pages use the dictionary and the locale-aware router. `app/api/auth/user` gains a field-restricted `PATCH` (language, theme, first_name, last_name, avatar) proxying DaaS `/users/me`, which is what the `LanguageSwitcher` uses to remember a locale choice across devices. `buildpad init|bootstrap --locales en,id [--default-locale en]` configures locales; `buildpad migrate i18n` moves an existing app onto `app/[lang]`; `upgrade` installs lib-module dependencies a release introduces; `validate` flags a duplicate root layout or a missing i18n module.

  **Every package reads its strings from the shared dictionary** (`ui-form`, `ui-table`, `ui-collections`, `ui-interfaces`, `ui-files`, `ui-users`, `ui-forms`, and the relation hooks in `@buildpad/hooks`): ~1,700 user-facing literals moved into `lib/buildpad/i18n/namespaces/*` with English defaults and a complete Bahasa Indonesia catalog. English output is unchanged; mount `BuildpadI18nProvider` (the CLI's `I18nProvider` does it) to render another locale. Main components gained a `translations` prop for per-instance overrides (VForm, VTable, CollectionList, CollectionForm, FileManager, UsersManager, FormBuilder, Upload, ListM2M/O2M/M2A, …); existing text props (`loadingText`, `noItemsText`, ListM2M `translations`) keep precedence. Dates and numbers shown by these components go through the provider's `formatDate`/`formatNumber` (browser locale and zone without a provider, pinned zone with one) — two visible differences: item counts are digit-grouped for the locale (`1,234 items`), and a cell holding an invalid date renders empty instead of "Invalid Date". The `DateTime` interface loads dayjs locale data on demand and localises its calendar. Storybook has a Locale toolbar (`en`, `id`, `ar` for RTL). `InterfaceErrorBoundary` is now a function-component wrapper around the class (same JSX usage). The ESLint rule `buildpad/no-untranslated-literal` guards the migrated packages. A dictionary slot counts as a plural entry only when every key is a CLDR category, so overriding `interfaces.selectRadio.other` no longer drops that namespace's sibling strings.

### Patch Changes

- Updated dependencies [b799724]
- Updated dependencies [b272d96]
  - @buildpad/utils@2.3.0
  - @buildpad/services@2.3.0
  - @buildpad/hooks@2.3.0
  - @buildpad/ui-form@2.3.0
  - @buildpad/ui-collections@2.3.0
  - @buildpad/types@2.3.0

## 2.2.0

### Patch Changes

- Updated dependencies [2b199c9]
  - @buildpad/hooks@2.2.0
  - @buildpad/ui-collections@2.2.0
  - @buildpad/services@2.2.0
  - @buildpad/types@2.2.0
  - @buildpad/ui-form@2.2.0
  - @buildpad/utils@2.2.0

## 2.1.0

### Patch Changes

- Updated dependencies [02324ef]
  - @buildpad/ui-collections@2.1.0
  - @buildpad/hooks@2.1.0
  - @buildpad/services@2.1.0
  - @buildpad/types@2.1.0
  - @buildpad/ui-form@2.1.0
  - @buildpad/utils@2.1.0

## 2.0.0

### Patch Changes

- @buildpad/hooks@2.0.0
- @buildpad/services@2.0.0
- @buildpad/types@2.0.0
- @buildpad/ui-collections@2.0.0
- @buildpad/ui-form@2.0.0
- @buildpad/utils@2.0.0

## 1.11.1

### Patch Changes

- 585362e: Batch of low/medium audit fixes across the relational stack.

  - All four relation item hooks (M2A, M2O, MultipleM2M, O2M) guard loadItems with a per-call request id, so an out-of-order response from a superseded call can no longer overwrite state with stale data.
  - ListO2M: editing a staged-created ($temp\_) row merges into its changeset.create entry instead of staging an update the backend can't resolve.
  - ListM2MInterface: the render-prop placeholder resolves {{field}} templates via the shared renderTemplate instead of printing the raw template string.
  - useRelationM2MItems requests the resolved junction PK field instead of a literal "id".
  - field-interface-mapper reads M2A allowed collections from snake_case `allowed_collections` (real DaaS storage) with camelCase fallback.
  - CollectionForm passes the loaded item's initial data (not schema defaults) as VForm initialValues.
  - ListM2M: header comment now documents that only junction-level operations are local-first; related-item edits persist immediately.

- 6d724ee: Selection quick-wins across Radio, CheckboxTree, Icon, MultiDropdown, Checkbox, and the form pipeline.

  - SelectMultipleCheckboxTree: search queries containing regex special characters no longer crash the field; label ids use useId() instead of Math.random() (SSR hydration); per-node disabled flag.
  - SelectMultipleCheckbox: per-option disabled flag; the allowOther swatch detects hex/rgb/hsl colors and styles via color-mix instead of producing invalid var(--mantine-color-...) names.
  - SelectMultipleDropdown: clearable is no longer gated behind allowNone; the selection-order sort copies Mantine's array instead of mutating it; aria-label is forwardable.
  - SelectRadio: the "Other" option stays checked while its input is open before any text is typed; aria-label is forwardable.
  - SelectIcon: formatTitle/renderIcon guard non-string values instead of throwing; aria-label forwarded to the trigger when no visible label is set.
  - FormFieldInterface forwards readonly state as the camelCase readOnly prop the interfaces actually consume.

- 565448a: Modal CollectionForm submits stay contained, and ListO2M's Create New no longer pre-fills the '+' placeholder as the child's FK.

  - CollectionForm's submit handler now stops propagation: callers render it inside a portaled Mantine Modal, and React bubbles the synthetic submit along the component tree — so saving the inner form also submitted an ancestor page form with its stale changeset.
  - ListO2M only pre-fills the reverse FK default when the parent is actually saved; for an unsaved parent ('+' placeholder) the link is staged into the changeset on save, as before — but the literal "+" no longer leaks into the created child's FK field.

- b8b5344: CollectionItemDropdown and SelectDropdownM2OInterface no longer corrupt numeric/non-`id` primary keys.

  - CollectionItemDropdown's Combobox path stringified the selected key (Mantine's `onOptionSubmit` value), so numeric PKs were emitted as strings and lost their `active` highlight. `onOptionSubmit` now resolves the submitted string back to the matching item's raw key.
  - The free-text collection input cleared the current item selection on every keystroke (`onChange` fired `handleCollectionSelect` per character). It now only commits — and clears the selection — when the typed value exactly matches an available collection, or on blur.
  - SelectDropdownM2OInterface hardcoded `.id` to read the current value, so a related collection with a non-`id` PK (e.g. a slug) always showed "No item selected" despite a value being set. It now resolves the PK via `relationInfo.relatedPrimaryKeyField`, falling back to `id`. A primitive value is also now wrapped under the resolved PK field before being handed to `renderSelectedItem`, instead of being cast as an item object as-is.

- a22729a: CollectionItemDropdown's value prop type matches the shapes its normalization already handles.

  The prop was declared as CollectionItemDropdownValue | null only, but the component accepts raw string/number keys, JSON strings, and resolved item objects at runtime. Under stricter consumer tsconfigs (e.g. buildpad-daas) the mismatch narrowed string checks to never and failed the consumer build.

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

- 577eda9: interface-catalog: add the missing `select-multiple-checkbox-tree` entry (S4.4/S8.4).

  `PROVISIONABLE_INTERFACES` had no entry for the checkbox-tree interface even though `select-multiple-checkbox-tree` is a real, resolvable interface id (`field-interface-mapper.ts` already has a `case` for it), `registry.json` already publishes it, and the component already ships from `@buildpad/ui-interfaces`. The catalog is what drives both in-repo pickers — `AddFieldModal` (via `provisionableInterfacesForType`) and `FieldPalette` (via `CATALOG_GROUPS`) — so until now a form author simply could not create a checkbox-tree field. It is also added to `CHOICE_INTERFACES` so the choices editor and the zero-choices save guard (`interfaceRequiresChoices`) treat it like the other choice-authoring interfaces.

  Both halves are new, and two limits are worth knowing rather than rediscovering later:

  - **The builder can only author a flat tree.** `ChoicesInput` is a `label=value` per-line textarea whose `Choice` is `{ text, value }`, while `TreeChoice` carries `children`. A tree field created through the form builder is therefore a single-level list; nested trees still have to come from DaaS-authored or hand-written `meta.options.choices`. `valueCombining` likewise has no editor and stays `'all'`.
  - **`types` mirrors `registry.json`, not the leaf's standalone capability.** That distinction is now documented in the catalog's module docstring.

  Supporting fixes so the new entry is actually sound end to end:

  - **`@buildpad/ui-interfaces`** — `SelectMultipleCheckboxTree` gained the `type` + normalize + re-serialize trio its two multi-select siblings already had. It is registered for `types: ['json', 'csv']` and the registry ships it standalone (`internalDependencies: []`), so a CLI-installed consumer renders it with no pipeline in front of it; a raw comma-string previously produced substring-matched reads via `String.includes`, character-spread writes, and a `TypeError: currentValue.filter is not a function` on the first uncheck. Tokens parsed out of a csv string are also mapped back to the declared choice value's type, so numeric choices on a csv column match instead of silently appending duplicates. A `null` value (the initial state of a nullable column) no longer crashes on mount, and the component now accepts a forwarded `aria-label` instead of announcing every tree field as "Tree selection".
  - **`@buildpad/ui-forms`** — `FormPreview.stories.tsx` had its own stale copy of `CHOICE_INTERFACES`, which would have rendered the new entry as "Choices option configured incorrectly" in the story that exists to prove every catalogued interface renders; it now imports the shared set. `FieldPalette` gained the `IconListTree` mapping `registry.json` already names, instead of falling back to the glyph already used by rich text.
  - **Tests** — the catalog is now pinned against `registry.json` in both directions, so a missing entry or a drifted `types` fails instead of shipping silently; the renderer-resolution check covers every declared type rather than only `types[0]`; and `csv` compatibility, previously unasserted, is now exhaustive.

- c6baa06: ListM2A: inline "Create New" now emits real item data instead of the collection name as the id.

  - The Create New modal's onSave passed JunctionItemForm's whole combined payload into `createItemWithData`, which re-nests its argument under the junction field — so the staged junction value was doubly wrapped and its first key was the collection discriminator. It now passes only the nested related-item fields as `itemData`, with remaining junction-level edits as `additionalData`.
  - The replace-mode payload builder resolved a nested row's id as `nested.id ?? Object.values(nested)[0]`, which returned the collection name for inline-created items (and the wrong field for collections whose PK isn't named `id`). It now resolves via `relationPrimaryKeyFields`, and when no PK exists yet (inline create) passes the whole nested object through so DaaS deep-creates the related item.

- 27a2515: ListM2A: stop the replace-mode payload from mass-unlinking off-page junction rows.

  The emitted M2A payload was built from `displayItems`, which is page-scoped (`useRelationM2AItems.loadItems` always sends `limit`/`page`), while the DaaS relation writer treats the payload as the complete set: it deletes every junction row for the parent, then re-inserts only what it received. With more junction rows than one page, staging any single change and saving deleted every off-page row. Bare-primitive entries can't patch over this the way ListO2M's preserve does — `processM2AField` ignores primitive entries entirely — so the emit now preserve-fetches every junction row for the parent (`limit=-1&page=0`, `count=exact`) at build time, drops staged deletes, applies staged sort updates to the payload order (payload order is what the backend persists as sort), appends staged creates, and emits the full `{ collection, item }` set. A failed or incomplete preserve-fetch (returned rows ≠ the server's exact count) aborts the emit instead of falling through, since an incomplete replace payload is destructive rather than merely incomplete. The fetch runs fresh per emit (not a mount-time snapshot), and emit dedupe now keys on _successful_ emits so an aborted build retries on the next change.

- 6375036: ListM2A: recognise every new-item sentinel before preserve-fetching.

  `isParentSaved` tested for `'+'` alone, while the canonical `isNewItem` helper — the one `useRelationM2A.loadItems` already gates on — also treats `'%2B'` and `'new'` as new. On a route like `/pages/new` the loader therefore declined to fetch while `isParentSaved` reported true, so the emit preserve-fetched against a literal `'new'` primary key. If the backend rejects that against a uuid column the emit aborts, and the new record saves with none of its staged rows.

  Also adds regression coverage for behaviour the preserve-fetch already had but nothing pinned: that the fetch is scoped to this parent (without the filter it returns every parent's junction rows and the replace-mode emit re-links them onto this one), that a bare-array response is normalised rather than read as an empty relation, and that the payload still spans all pages when an active search has narrowed the visible set.

- 2b8413c: ListM2A: drag reorder now works end-to-end and paginated sets are handled safely.

  - Multi-position drags previously looped moveItemUp/moveItemDown against stale state within one tick, staging only a single-position swap. handleDragEnd now computes the full reordered array once (arrayMove) and stages it with a single reorderItems call.
  - `useRelationM2AItems.displayItems` now orders items by the (possibly locally-staged) sort value. Staged reorders previously changed nothing observable: the list snapped back to fetch order and the emitted replace-mode payload — whose order is what the backend persists — kept the old order.
  - reorderItems/moveItemUp/moveItemDown accept a `pageOffset` so any future cross-page reorder writes global sort values instead of page-local 1..N.
  - Drag is now gated on `totalCount <= limit` (all pages, not the current page's row count) — reordering a paginated M2A emits a payload containing only the loaded page, which replace-mode would persist by deleting the other pages' junction rows. The drag-disabled notice uses the same condition, so paginated lists explain why drag is off instead of silently hiding the handles.

- 0408b2c: ListM2M: dedupe the load-items effect against fresh prop literals / React 18 StrictMode double-invoke (was firing an identical query twice on mount), and route the disabled batch-edit button's tooltip through the existing i18n translations system instead of a hardcoded English string. The parent-cleared reset branch also no longer bumps refreshKey on initial mount with an empty value — the remaining double-fetch path the signature dedupe alone couldn't catch.
- 12f823c: ListM2M: paginated reorder writes global sort values, staged creates render only on the last page, and the broken batch-edit trigger is disabled.

  - `reorderItems`/`moveItemUp`/`moveItemDown` in useRelationMultipleM2M accept a `pageOffset` (ListM2M passes `(currentPage - 1) * limit`), so reordering on page 2+ no longer collides with every other page's 1..N sorts. The staged updates are emitted in the ChangesItem and persist on save.
  - `displayItems` now orders by the (possibly staged) sort value, so an arrow reorder is visible immediately instead of only after a server round-trip.
  - Locally staged creates previously rendered on every page (the hook appends all of `changes.create` to whatever page is fetched); ListM2M now shows them only on the last page, where totalCount already accounts for them.
  - The batch-edit button opened `CollectionForm(mode='edit', id=undefined)` — an empty broken form with no batch-apply logic behind it. It is now disabled with an explanatory tooltip until a real batch-edit flow exists.

- 594c277: ListM2M's items query resolves the bootstrap "id" fields default to the related collection's real primary key.

  The fields prop defaults to ["id"] as a placeholder meaning "the primary key", but both query-building sites prefixed it literally as `${junctionField}.id` — requesting a nonexistent column and 500ing the list for any related collection whose PK isn't named id. The bootstrap sentinel now resolves to relationInfo.relatedPrimaryKeyField (dynamic since the hardcoded-PK fix); explicitly-passed field names are untouched. Same policy as the resolveRelationFields fix that landed with the relation-hooks PK work.

- 2be8218: Fix ListM2M arrow-reorder misalignment with staged creates (N2).

  `moveItemUp`/`moveItemDown` in `useRelationMultipleM2M` recomputed their own "visible" array from the hook's unfiltered `displayItems` (includes every staged create, globally sorted), while `ListM2M` passed an `index` from its own page-local `visibleItems` (staged creates hidden on any page that isn't the last). Whenever a staged create existed, the two arrays disagreed and the arrow reorder moved the wrong item. Both functions now take the caller's exact page-local array instead of an index they re-derive differently — this is a breaking change to their signature (`(pageItems, index, pageOffset?)` instead of `(index, pageOffset?)`).

- 1226ec5: ListM2M: resolve the display-template label immediately when picking or creating an item, not just after save+reload.

  Picking an item via "Add Existing" only ever staged `{ [junctionField]: { id } }` locally, so a display template referencing e.g. `name` had nothing to resolve against and rendered a blank label until the parent form was saved and the list reloaded — most visible when adding a relation on a brand-new, unsaved parent, where no reload ever happens.

  The select modal has already loaded the rows it is showing, so `BulkAction.action` now receives them alongside the selected ids (`(selectedIds, selectedRows?)` — a new optional parameter, so existing bulk actions are unaffected), and the modal's list is asked for whatever fields the display template needs. `ListM2M` passes those rows to `selectItems`, which keeps them in display-only state so the label resolves immediately, with no extra request and no await between the click and the modal closing. "Create New" does the same with the record `CollectionForm` just returned.

  The staged junction payload deliberately stays reference-only (exactly the related primary key): `CollectionForm` distinguishes "link this existing row" from "deep-create a new one" by that object carrying nothing else, so display fields must never be merged into it. A regression test in `@buildpad/hooks` now pins that contract against the same flatten logic the save path uses.

- 1bf1731: ListM2M: fetch the fields referenced by the row-display template.

  The API `fields=` query was built only from the `fields` prop (defaulting to the bootstrap `["id"]`), independent of the `template` used for rendering — so a field configured with a template but no explicit `fields` fetched only the related primary key, and every row rendered blank. `ListO2M` and `SelectDropdownM2O` already merge template-referenced fields into their queries; `ListM2M` never got the equivalent.

  Template paths are normalised before use, because M2M templates arrive in both conventions: an explicit `template` prop may be junction-relative (`{{tag_id.name}}`) or related-relative (`{{name}}`), while the related collection's `display_template` and the `{{ pk }}` bootstrap are always related-relative. Related-relative paths are prefixed with the junction field for the junction query and used bare when querying the related collection directly. Sending an unprefixed path to the junction table asks it for a column it does not have, which fails the whole request rather than just rendering a blank label.

  Row labels resolve against the related record with junction columns available but never shadowing it, so `{{ id }}` means the related item's key and a junction column sharing a name with a related one no longer wins.

- 46afe83: ListO2M: fixes the `.id` assumptions behind R6.1 for related collections whose real PK column isn't named `"id"`, plus several staged-change bugs found alongside them.

  1. The "select all" header checkbox built `selectedIds` from `displayItems.map((i) => i.id)`, but every per-row checkbox is keyed by `getPk(item)` (the resolved real PK). For a non-`"id"`-PK collection this mismatch meant select-all populated the set with `undefined`, so no row ever showed as checked and batch actions silently targeted nothing. Select-all state is now derived from membership rather than by comparing the Set's size to the row count (which read as "all selected" on a different page), and selections are pruned when a row leaves the list.
  2. The edit modal opened `CollectionForm` with `id={currentlyEditing?.id}` instead of the resolved PK — for a non-`"id"`-PK collection this was always `undefined`, so clicking "Edit" on an existing row silently opened the form in create mode instead. `mode` now follows the resolved id, so an "edit" modal can no longer route Save into `createOne`.
  3. The `$temp_` sentinel on a staged create was overwritten by the real `id` that `CollectionForm` merges into every `onSuccess` payload, so every `$temp_` guard mis-branched: removing a just-created child staged a delete _and_ left the create in place, and editing one PATCHed a child that was not linked yet.
  4. Un-staging a link left any edit staged against that row in the changeset, so a record the user had just removed was still emitted and would be updated and re-linked on save. Staged edits are also now applied to staged-link rows, which previously rendered stale values and emitted a second entry for the same PK.
  5. Emitted update entries no longer reassert the PK key over the form data, so renaming a user-editable PK column is not silently discarded.
  6. Reorder arrows passed a `displayItems` index — which is padded with staged links and creates — into handlers that index the fetched rows, swapping in `undefined` after issuing real PATCHes for earlier indices. They now resolve the row's real index and are disabled for rows that only exist locally.
  7. The table rendered the raw `fields` prop, whose bootstrap default is `["id"]`; for a non-`"id"`-PK collection that produced an empty "Id" column and a sort by a column that doesn't exist. It now renders the resolved PK, the same substitution the `fields=` query already made.
  8. Staged links/updates/deletes are reset when the parent record changes, so record A's staged changes are no longer emitted for record B when the host swaps `primaryKey` without remounting.

  Not changed, and now documented in the source: object-shaped payload entries keep their literal `id` key. The relation writer resolves records via `itemObj[manyPrimary]`, but `directus_relations.many_primary` is `TEXT NOT NULL DEFAULT 'id'` and is hardcoded to `"id"` at every DaaS write site — this repo never sends it. Re-keying those entries by the related collection's real PK column makes the lookup miss, so the writer falls through to its create branch and INSERTs a row that already exists. Supporting a non-`"id"` PK on the write path needs a backend change (populate `many_primary`), not a client change. The `$delete` marker has no reader in DaaS at all, so removing a fetched row while the parent is unsaved currently has no backend representation.

- 5056ef3: ListO2M: close the saved-parent mass-unlink holes around the changeset emit.

  The emit effect now maintains a preserve set — the full id list of the parent's currently linked children — and appends it to every saved-parent payload, so the relation writer's authoritative handling of that payload can't deselect unrelated children. Concretely:

  - Reverting a staged link (stage → un-stage) re-emits the full current id set (a no-op re-link) instead of `[]`, which the writer answers by unlinking or deleting every child.
  - Emits are synchronous whenever a known-good preserve set exists (the first successful fetch seeds it, and it is re-fetched in the background after each emit, re-emitting only when the server set actually changed). The parent form is never left holding an outdated payload during a fetch round-trip, so a Save clicked mid-fetch can no longer submit a reverted change.
  - Direct mutations on a saved parent (row unlink/delete, creating a child via the modal) update or invalidate the preserve set and re-emit, so a pending payload can't re-link a removed child or deselect a just-created one.
  - A preserve fetch that fails — or that returns a row set not matching the server's exact count (e.g. a server-side row cap), or rows missing their primary key (e.g. stripped by field permissions) — never produces a destructive payload: with no cached set the emit is withheld and an inline error with a Retry action is shown; with a cached set the synchronous emit has already delivered the last known-good payload.

- 7b415ad: ListO2M: fix three ways pending relational changes were lost.

  - Mounting the field with an existing value no longer emits `onChange([])`, which silently wiped the O2M value on the next save.
  - "Add Existing" on an unsaved parent now stages into a dedicated `link` bucket, so the picked item renders in the list and is emitted with the parent FK on save. It previously staged into `update`, which only patches items already loaded from the server, so the selection disappeared and was never saved. Links are emitted as a reference (`id` + FK) rather than the fetched display fields — echoing those back makes the API drop the entry when the display template contains a nested path such as `{{author_id.name}}`.
  - Staged creates now take their `$index` from a ref, so an interleaved create → edit → create no longer hands the same `$temp_` id to two rows (which made both disappear when either was removed).

  Un-staging the last pending change still emits `[]`, so the parent form drops the field edit instead of saving an item the user removed.

- 1523349: M2M: alias the junction PK onto `.id`, fix the junction save path, and make ListM2M refetch on a record switch.

  - **Junction updates are no longer silently dropped on save.** `CollectionForm`'s M2M flush read the junction row's PK as a hardcoded `entry.id`, while the hook keys its staged update entries by the junction's real PK column. For any junction table whose PK isn't named `id`, every staged update (reorder, junction-field edit) was skipped and the save still reported success. The junction PK is now resolved from the schema and read by name, and a key mismatch throws instead of skipping.
  - **`useRelationMultipleM2M` aliases the junction PK onto `.id` for fetched items** (previously only locally-created ones got it), so `ListM2M`'s React keys, DnD sortable ids and drag-end matching work for junctions whose PK isn't `id`. The alias is applied after local edits are overlaid (a staged edit can carry its own `id`) and falls back to the row's existing `id` when the PK column is absent from the response, rather than overwriting every row's identity with `undefined`.
  - **Staged changes are discarded when the parent record changes.** Previously they survived, so navigating between records without a remount let record 1's staged links and deletions ride onto record 2 — and saving record 2 also mutated record 1.
  - **`existingItemCount` is inferred from page fullness** instead of `meta.total_count`, which on this backend is the unfiltered collection count. It reported the whole junction table as one parent's count, which disabled drag-and-drop entirely, hid staged creates behind a bogus page count, and rendered phantom pagination.
  - **`ListM2M` refetches when `primaryKey` switches to another record** (the load-signature dedupe omitted it, so the previous record's rows stayed on screen), and clears them when switching to an unsaved parent. `refreshKey` is compared separately from the signature so a record switch that also clears `value` doesn't fire the same query twice. Page, search and selection reset on the switch, and a failed load no longer poisons the dedupe permanently.
  - **Multi-select assigns distinct sort values.** Every id in one batch previously got the same value, losing the chosen order on save.
  - **The select modal's "already linked" exclusion covers every page**, not just the loaded one — it was offering items already linked elsewhere, staging duplicate links.
  - Smaller fixes: a guarded load no longer strands the loading state, and the junction-fields form is hidden for not-yet-saved rows rather than fetching a `$new-` sentinel id.

- ad9c415: SelectMultipleDropdown and SelectMultipleCheckbox normalize csv-string values themselves.

  Both are registered for json (array) and csv (comma-string) storage but assumed arrays. The FormFieldInterface pipeline already normalizes for its own leaves, but a consumer using either exported component directly still hit the raw-string failure cluster: silently dropped data in the dropdown (Array.isArray ? ... : []), and substring-match reads, character-spread corruption, uncheck TypeErrors, and an allowOther render crash in the checkbox. The leaves now accept a `type` prop ('csv' | 'json'), normalize string values on read (also inferring csv storage from an observed string), and re-serialize to a comma-string on write for csv storage — composing with the pipeline without double-joining.

- 1f2bcff: Radio per-choice icon/color, checkbox-tree UX fixes, multi-dropdown allowOther/icons, and a checkbox allowOther double-render fix.

  - SelectRadio (S3.3): `RadioChoice` now supports `icon`/`color`, rendered next to the label. As a side effect, per-choice (and group-default) checked-state color is now applied via Mantine's native `color` prop instead of a `styles`-prop `&[data-checked]` selector that does nothing in Mantine v8 (S3.4).
  - SelectMultipleCheckboxTree: a fully-selected parent in `leaf` mode now shows checked instead of stuck indeterminate (S4.5); searching a parent's own text no longer hides all its children (S4.6); cascade toggles ('all'/'leaf' modes) now skip disabled descendants (S4.7, on top of the existing per-node `disabled` support); `data-testid` is now scoped by index path instead of the raw (possibly colliding) value (S4.8 residual); nodes on the path to a search/selection match now force-expand past a prior manual collapse (S4.9); recursive walkers now cap at a depth of 100 as a defensive guard against cyclic input (S4.10); `color` now gets the same `var(--mantine-color-X-6)` normalization as its sibling checkbox (S4.11).
  - SelectMultipleDropdown: `allowOther` is now implemented (Enter/blur commits typed free text, mirroring SelectDropdown's manual creatable pattern) instead of silently doing nothing (S6.2); `DropdownChoice` now supports `icon`/`color`, rendered in the option list, and the global pill `color` is normalized for hex/rgb/hsl the same way `SelectMultipleCheckbox` already does (S6.3).
  - SelectMultipleCheckbox (S7.3): a custom "other" value committed via its own input row no longer also renders as a second, separate read-only checked checkbox — the live row now takes precedence.
  - Leaf-mode parent state counts only selectable (or already-selected) leaves, so an unselected disabled leaf no longer holds the parent at an indeterminate state the cascade toggle can never resolve.

- 925e201: useRelationM2M/useRelationO2M resolve real primary keys instead of hardcoding "id", and ListO2M keys rows by the resolved PK.

  - `relatedPrimaryKeyField`, `junctionPrimaryKeyField` (M2M) and `relatedPrimaryKeyField`, `parentPrimaryKeyField` (O2M) were hardcoded to `id`/`uuid` (junction: `id`/`integer`). They are now detected from the collection schema (`is_primary_key`), the same way useRelationM2A already does, with the old values as a graceful fallback when the schema can't be read.
  - `useRelationO2MItems` and ListO2M now key every read/write off the resolved PK field. Hardcoded `.id` made removeItem/deleteItem/reorderItems hit `/api/items/{collection}/undefined` (silent no-ops) and corrupted staged-change matching, React keys, and checkbox selection for any related collection whose PK isn't literally `id`.
  - `resolveRelationFields` drops the bootstrap `"id"` default from `fields=` queries when the resolved PK isn't `id` — that placeholder referenced a column that doesn't exist on such collections and 500'd the request. (Overlaps in intent with PR #99's M2M-side fix; reconcile when both land.)
  - Known limit, unchanged here: ListO2M's emitted payload entries still key items by a literal `id` property. That backend-contract check has since been done (see the ListO2M changeset in this same release): the literal `id` is what the relation writer actually reads, because `directus_relations.many_primary` is always `"id"` in practice — so this shape is correct, and supporting a non-`id` PK on the write path needs a backend change rather than a client one.

- 4a31fb5: SelectDropdown: allowOther can now actually commit a custom value.

  Mantine v8's Select has no creatable mode and its onChange never fires for text matching no option, so the old allowOther branch was unreachable — typed values could never be committed. Free text is now committed manually on Enter or blur (unless it matches an existing choice), and an already-committed custom value is injected as a synthetic option so the field displays it instead of blank.

- 24ebfc2: SelectDropdown & SelectMultipleDropdown: rework the `allowOther` free-text commit path (V3-2, V3-3, N3-b and adjacent holes).

  - **Enter commits are now deferred one microtask.** Mantine invokes the consumer `onKeyDown` before its own Enter handling, so nothing Mantine is about to do (preventDefault, selecting a highlighted option) is observable in the handler itself; the deferred commit instead consults a selection flag set by the chained `onOptionSubmit`, which Mantine fires synchronously in the same task. One Enter on a highlighted option now produces exactly one `onChange` with the resolved choice value — previously it double-emitted the raw search text first. A consumer `selectProps.onKeyDown` that preventDefaults Enter (the usual anti-form-submit guard) no longer affects the commit wiring.
  - **`onOptionSubmit` also eagerly syncs the search text to the submitted option's label** (and fires even when re-submitting the currently-selected option, which Mantine's `onChange` skips), so a blur that lands before the controlled value echo — or after a no-op re-select — no longer commits the abandoned filter fragment over the selection.
  - **`lastCommittedRef` stays in sync with the current value** (trimmed) via an effect and is also updated on every selection, so re-typing a previously committed value always commits again — including for consumers that don't echo the value back into `value`.
  - **Text naming an existing choice resolves to that choice** (`onChange(choice.value)`) instead of being silently dropped — typing an exact label with no highlighted option used to be a dead keystroke whose text blur then wiped. Comparisons are trimmed-to-trimmed, so whitespace-padded values/labels can't produce spurious commits on focus traversal.
  - **`readOnly`/`disabled` fields never emit** from the commit path, an Enter that confirms an IME composition (`isComposing` / keyCode 229) is ignored, and Escape restores the selected choice's label rather than exposing the raw stored value.

- 0ad17fc: SelectDropdown: fix icon visibility when a choice has both `icon` and `color` set (S2.5).

  - `renderOption` previously hid the icon whenever a color was also present, showing only the color swatch.
  - The closed input's `leftSection` never showed the selected choice's own icon/color at all — once a value was picked, `showGlobalIcon` correctly turned off the global fallback, but nothing filled that gap, so the input went blank instead of showing the selection's own icon.

  Both now mirror each other: a choice with both `icon` and `color` shows both, in the option list and in the closed input.

  Composed with the earlier glyph-rendering fix: icons in both places render via the shared IconDisplay (Tabler glyphs), never as the raw Material name string.

- 432125d: SelectDropdown renders real icon glyphs instead of raw Material names, gets a forwarded aria-label, and SelectIcon's category list no longer duplicates icon names.

  - SelectDropdown's `leftSection` and option rows printed the literal icon name string (e.g. `code`) instead of a glyph — now rendered via the shared `IconDisplay` (select-icon's `ICON_MAP`).
  - SelectDropdown dropped `aria-label`, leaving the Select with no accessible name beyond its placeholder. It's now accepted and forwarded to the underlying `<Select>`.
  - SelectIcon's `ICON_CATEGORIES` listed 10 names in two categories each (e.g. `lock`, `vpn_key`, `fingerprint` in both "Action"/"Communication" and "Security & Identity"), producing duplicate `data-testid`s and double-highlighting a selected duplicate. Categories are now deduped so each icon name appears in exactly one category.

- 2f6ad88: SelectDropdownM2O: clearing the value now resets the shown item, and picked options emit their real (typed) key.

  - The item-load effect only handled the truthy branch, so a value going non-null → null (clear button, or an external reset) kept the previously-loaded item on screen — the field showed a stale label while its value was empty. The effect now calls clearItem() in the else branch.
  - onOptionSubmit forwarded Mantine's always-stringified option value straight to onChange, storing numeric foreign keys as strings and breaking the `active` highlight (a raw comparison that never matches a re-stringified value). The submitted string is now resolved back to the matching item and its real key is emitted; the table-layout path already did this.

- 4becd38: SelectDropdown and SelectMultipleCheckboxTree edge-case fixes (N3/N4).

  - SelectDropdown: `selectProps` no longer silently disables the `allowOther` commit wiring (consumer-supplied onBlur/onKeyDown/onSearchChange now compose instead of overwrite); blur/Enter no longer re-commit an unchanged value; Enter on a highlighted option no longer double-emits; Escape now discards typed-but-uncommitted text instead of letting the following blur commit it.
  - SelectMultipleCheckboxTree: tree node collapse/expand state no longer resets when a search query changes which siblings are filtered out — keys are now derived from each node's position in the unfiltered choices tree instead of the filtered array's own index.

  Reconciled with the earlier auto-expand fix (S4.9): node identity is stable across searches, so a manual collapse survives filtered-index shifts — but a query matching a collapsed branch's descendant still force-expands it, since a match hidden under a collapsed ancestor reads as "no results".

- 5802243: SelectIcon: forward extra props safely, accept both `autoFocus` spellings, and unify the unknown-icon fallback (S5.5, S5.7).

  **Prop forwarding (S5.5).** `SelectIcon` now forwards extra props to its trigger `<Button>`, so a consumer can pass `data-*` attributes and event handlers. Note this is a _new_ capability rather than parity: of the selection leaves, `SelectDropdown`, `SelectRadio`, `SelectMultipleCheckbox` and `SelectMultipleDropdown` take no rest props at all, and `Boolean`/`Toggle` forward a rest that is closed at the type level.

  Because `FormFieldInterface` passes DaaS schema metadata to every leaf — `type`, `collection`, `field`, `primaryKey`, `maxLength`, `nullable`, `defaultValue` — plus admin-authored `meta.options` spread unfiltered, forwarding has to be guarded:

  - Those metadata props are declared and destructured-and-discarded, mirroring the existing guard in `input/Input.tsx`, so none reach the DOM as invalid attributes.
  - `type` matters most. Mantine's `UnstyledButton` applies its `type: "button"` default _before_ its own rest spread, so a forwarded `type` wins — and `field.type` is a DaaS abstract type (`string`, `uuid`, …), never a valid button type. An invalid `button@type` falls back to `submit`, and `CollectionForm` renders fields inside `<form onSubmit={handleSave}>`, so the trigger would have saved the record when the user clicked merely to open the picker. `type="button"` is now pinned, and the forwarded value discarded.
  - The rest spread is declared first, so component-owned props always win: rest may add, never override.
  - The rest is typed (`SelectIconTriggerProps`) rather than an `[key: string]: unknown` index signature. An index signature would have disabled excess-property checking on every call site — `valeu`, `onChagne` would compile and ship to the DOM. `data-*` never needed it: TypeScript always permits non-identifier JSX attribute names.

  **Autofocus (S5.5).** Both `autoFocus` and `autofocus` are accepted. The form pipeline (`VForm` → `FormField` → `FormFieldInterface`) sends the lowercase spelling, so a camelCase-only prop would never have fired for the only in-repo caller.

  **Fallback glyph (S5.7).** The trigger's `renderIcon` and the read-only `IconDisplay` companion used different glyphs for the same "stored name with no `ICON_MAP` entry" condition. Both now use `DEFAULT_UNKNOWN_ICON` (`IconQuestionMark`) _with the same stroke and `aria-hidden`_ — sharing the component alone still left them at different stroke weights. The constant is exported from the package barrel so the two can't drift again. The trigger also surfaces the raw stored name via the icon's own SVG `<title>` (Tabler's built-in `title` prop, which reaches assistive tech) instead of a bare `?`; the picker grid does not, since its cells already carry a formatted title.

  **`@buildpad/ui-users`.** `IconDisplay`'s default fallback changed, and `RolesManager` was the one caller relying on it — every role with no icon would have rendered a question mark instead of a users-group glyph. It now passes `fallback={IconUsersGroup}` explicitly, matching how the policy surfaces already pass `fallback={IconShield}`.

- 4355c8e: SelectMultipleCheckbox: per-choice icon/color, plus the checked-color fix.

  1. **Per-choice `icon`/`color`** (`Option.icon`, `Option.color`), matching SelectRadio's existing S3.3 behaviour — a choice's icon renders before its label, or a colour swatch when only `color` is set, and `choice.color` overrides the group-level `color` on the checkbox itself (S7.2).

     Colour values are passed through **verbatim**, not reduced to a palette name. Mantine's `color` prop already accepts any CSS value (a non-palette string is returned untouched), so `var(--mantine-color-blue-3)` resolves correctly while the palette-reduced `blue-3` is neither a palette reference nor valid CSS and would compute the checked box to transparent. `ColorSwatch` never theme-resolves at all — it assigns the value straight to `backgroundColor` — so a bare palette name there renders no colour whatsoever. The shared `paletteNameFromColor` helper now lives in `select-icon` alongside `IconDisplay` and is used only where a palette _name_ is genuinely required (string interpolation that rebuilds a `var()`); it anchors the shade suffix so a palette whose own name contains `-6` is not mangled.

     The icon map is loaded **on demand**. `IconDisplay` resolves a Material icon name through a 257-entry table via a dynamic index, so a static import cannot be tree-shaken and made this component roughly 6x larger gzipped for every consumer — including the majority whose choices carry no icon. It now loads only when a choice actually has one; a field without icons never fetches it.

  2. **The group-level `color` prop's checked state was never rendering.** The checkbox's `wrapperProps={{ style: {...} }}` is spread onto `InlineInput`'s props _after_ Mantine's own computed `style` (which carries `--checkbox-color` and `--checkbox-size`), and a plain object spread is last-wins on the `style` key — so the resolved CSS variables were dropped outright, whether the colour came from the group default or a per-choice override. Switching to `styles={{ root: {...} }}` merges through Mantine's `getStyles` instead. This is now applied to **both** checkboxes in the file; the `allowOther` custom-value checkbox had the same construct and would otherwise have kept checking in the theme colour while the choices above it checked in the configured one.

  **Registry.** `select-multiple-checkbox` imports `IconDisplay` from `select-icon`, which the registry entry did not declare — so `buildpad add select-multiple-checkbox` emitted a file importing a component that was never installed. `select-radio`, `select-dropdown` and `select-multiple-dropdown` already carried the same undeclared import, and `map-with-real-map` the same class; all five now declare it, along with the `@tabler/icons-react` dependency the emitted files need. `pnpm registry:check` gained a check that resolves every relative import in a shipped file against that entry's own files and its `registryDependencies`, so this cannot recur silently — the existing check compares file hashes against version bumps and has no notion of an import graph.

- 79c22f7: SelectMultipleCheckboxTree: survive a cyclic choices tree, and make the toggle lookup O(1) (S4.10).

  A choices tree containing a cycle — a node whose descendants loop back to it, e.g. a malformed API response reusing a shared object reference — could take the component down. `handleToggle` resolved the clicked node with an unguarded depth-first search, so a cycle reached before the target overflowed the stack on the first toggle.

  Rather than add a depth cap to that one search, the lookup is now a `Map` from value to node, memoized on `choices` and built with a `WeakSet` of visited nodes. Three things follow:

  - **Cycles are detected, not merely bounded.** A depth cap only limits how long a cycle spins, and does not survive a node listed _twice_ in its own children: that fans out 2^depth and exhausts memory long before any cap bites — a frozen tab rather than an empty branch. Visited-node detection terminates on any cycle shape. The same treatment is applied to the two walkers that rebuild the tree for rendering, which cycle independently of the toggle; there it is an ancestor-chain check, since a node is only cyclic if it appears within its own subtree.
  - **No false negatives on deep data.** A cap silently stops resolving nodes that are still on screen: the render-side walker keeps one level more than a capped search would reach, so a node at that boundary rendered but its click did nothing. An exact lookup has no boundary to disagree about.
  - **The traversal is no longer duplicated.** The component already walked the identical tree with identical dependencies to collect `choiceValues` for csv normalization; that list is now derived from the same map, and the per-toggle re-walk is gone.

  First occurrence wins, preserving the depth-first ordering the previous search had.

- af56a74: SelectMultipleDropdown: fix the `allowOther` free-text commit path and option rendering (V3-6).

  - **Enter on a highlighted option no longer double-emits.** The commit is deferred one microtask and consults a flag set by a chained `onOptionSubmit`, because this component's `onKeyDown` runs _before_ Mantine's own Enter handling — so `event.defaultPrevented` cannot be used to detect it. Previously one keystroke emitted twice (the raw filter text, then the resolved option), and the second emission overwrote the first, discarding the typed text. A consumer that preventDefaults Enter (the usual guard against a wrapping form submitting) no longer loses the commit, and an Enter confirming an IME composition is ignored.
  - **Text naming an existing choice now selects that choice** (matched case-insensitively, so "REACT" finds "React") instead of being silently discarded. Custom values are still compared case-sensitively, so case-distinct free-text entries such as `ember` and `Ember` remain separate — on a free-text field the casing is user data.
  - **`maxValues` now caps manual commits**, and a commit blocked by the cap leaves the typed text in the box instead of erasing it with no feedback.
  - **Commits are suppressed while the field is `disabled` or non-`searchable`**, so disabling a focused field mid-edit (the standard "disable while saving" pattern) no longer commits its pending text on the resulting blur.
  - **Clearing the selection keeps csv storage intact.** The empty selection now emits `''` rather than `null` under csv storage, and the storage-shape inference is latched, so subsequent writes stay comma-strings instead of switching to arrays.
  - **Rendering:** a choice that sets both an icon and a colour now shows both (the colour was dropped whenever an icon was present), the selected-option check is a proper `IconCheck` rather than a literal `✓` character inside the option's accessible name, and `hidePickedOptions`/`limit` now work in non-searchable mode (the custom `filter` was returning the unfiltered option list).

- eb662e3: SelectMultipleDropdown: fix dedup-drop type corruption for already-selected values (S6.6).

  Two choices whose values stringify identically (e.g. number `1` vs string `'1'`) only ever have the first survive the render-time dedup. `handleChange` rebuilds the _entire_ selected array from Mantine's stringified selection on every toggle, so an already-selected "dropped twin" (e.g. a stored string `'1'`) was silently re-typed to the surviving choice's type (`1`) whenever the user toggled any unrelated item — not just the colliding one. Already-selected values now keep their exact stored type; only genuinely new selections resolve through the choices list.

- ee5bbd6: SelectRadio: stored falsy values (0, false) are treated as real selections, and choice matching tolerates string/number type mismatches.

  - `!value`-style guards became `value == null`, so a stored `0` or `false` no longer renders as "nothing selected" (or gets misrouted to the "Other" input when allowOther is set).
  - In-choices detection stringifies both sides, matching the highlight/emit logic that already did — a choice authored as `'3'` matches a stored integer `3`.
  - The radio-group value no longer collapses `0`/`false` to `''` via `String(value || '')`.

- 4aad6ac: SelectRadio: a choice missing `text` no longer crashes the field, and choices whose values stringify identically no longer collide on React keys.

  - The width-measurement reducer read `val.text.length` unguarded, so one malformed/seeded choice without `text` threw during render. It now treats missing text as `''`, and the radio label falls back to the choice's value.
  - Row keys are index-qualified; the native radio `value` stays unqualified — two choices stringifying identically still share one native selection slot, which is audit 3.7's separately-documented limitation.

- a5478f4: SelectRadio: choices whose values stringify identically (e.g. number `1` vs string `'1'`) no longer share one native radio group value (S3.7) — previously selecting either one visually checked both. The second occurrence is dropped, matching the treatment `SelectDropdown` already got for the same collision (the dropped choice was never independently selectable anyway, since `handleChange` already resolved to the first match).
- e078a74: Choices whose values stringify identically (e.g. number 1 vs string '1') no longer crash SelectDropdown/SelectMultipleDropdown or warn in SelectMultipleCheckbox(Tree).

  - The dropdowns build Mantine data arrays that require globally-unique string values; a colliding pair hard-crashed the field ("Duplicate options are not supported"). The second occurrence is now skipped, matching the existing first-match selection resolution — the dropped choice was never independently selectable.
  - The checkbox and tree leaves key rows by index + stringified value instead of the stringified value alone, eliminating React's duplicate-key warning; selection state already compared real typed values and is unchanged.

- 4355f4d: Tree, checkbox, and CollectionItemDropdown: fix six V3-7 quirks.

  **SelectMultipleCheckboxTree**

  - Clicking the chevron to collapse an auto-expanded ancestor (search matched a descendant) was a silent no-op — toggling `manuallyExpanded` recomputed `expanded` back to `true` anyway since the auto-expand condition still applied. An explicit click now wins, by storing the user's choice together with the auto-expand context it was made in. Both `searchQuery` **and** `showSelectionOnly` feed that context: keying on the search alone would leave a user-collapsed node collapsed when "Show Selected" is clicked, hiding the very selection that mode exists to reveal.
  - `data-testid`s were derived from each node's index in the _filtered_ array, so they shifted whenever search or `showSelectionOnly` changed which siblings were visible. They are now derived from each node's position in the **unfiltered** array. The format is unchanged (`checkbox-0`, `checkbox-0-2-1`) — only its stability — so no existing selector breaks.
  - `valueCombining='all'` counted disabled descendants when deciding whether a parent is fully checked, while the cascade toggle deliberately refuses to select them (S4.7). A single disabled descendant therefore held the parent at indeterminate forever, with every further click re-emitting an identical selection. The `'leaf'` branch already carried this fix; `'all'` now matches.

  **SelectMultipleCheckbox**

  - The "already backed by a live row" exclusion (S7.3) matched a stored value against every row's typed text, regardless of whether that row was even checked. A stored _number_ (e.g. `5`) was hidden entirely whenever an unrelated, unchecked row's in-progress text happened to be the _string_ `"5"`. Only checked rows are considered now. The comparison itself stays string-based: a row's value is always its typed text, so a strict-equality test could never match a stored number or boolean, and the entry would render twice — once read-only and once as the row.

  **CollectionItemDropdown**

  - Blur committed the typed collection text as-is even when it didn't resolve to a real collection, wiping the item selection and pointing `selectedCollection` at something that doesn't exist. It now reverts the draft instead — but only when the collection list is actually known. The list starts empty and is filled by an async fetch that can also fail outright, and treating "we haven't loaded it yet" as "that isn't a collection" silently discarded valid typed input, removing the free-text escape hatch exactly when the menu can't offer one.
  - Typing a valid collection in full committed twice: once from the change handler and again on blur, because blur compared the draft against `selectedCollection`, which a controlled prop that doesn't echo `onCollectionChange` never updates — and the form pipeline never passes that callback at all. Blur now compares against what was actually last committed.
  - Retyping the current collection (e.g. backspace + retype the same characters) cleared the item selection even though the collection never changed. Only that destructive half is now skipped: the pick is still reported to the parent, since "value unchanged" and "user made no choice" are different events and a parent that has lost its collection relies on the callback to learn the user re-confirmed one.

- Updated dependencies [585362e]
- Updated dependencies [6d724ee]
- Updated dependencies [89f532b]
- Updated dependencies [565448a]
- Updated dependencies [c6db1e6]
- Updated dependencies [c67c651]
- Updated dependencies [ddbc1bd]
- Updated dependencies [ce313ea]
- Updated dependencies [d38d37c]
- Updated dependencies [50a4057]
- Updated dependencies [08127f0]
- Updated dependencies [d5c9eee]
- Updated dependencies [577eda9]
- Updated dependencies [4a53873]
- Updated dependencies [2b8413c]
- Updated dependencies [12f823c]
- Updated dependencies [2be8218]
- Updated dependencies [1226ec5]
- Updated dependencies [944c25c]
- Updated dependencies [1523349]
- Updated dependencies [4026571]
- Updated dependencies [925e201]
  - @buildpad/hooks@1.11.1
  - @buildpad/ui-collections@1.11.1
  - @buildpad/utils@1.11.1
  - @buildpad/ui-form@1.11.1
  - @buildpad/services@1.11.1
  - @buildpad/types@1.11.1

## 1.10.0

### Patch Changes

- 4976915: Widen `CollectionItemDropdown`'s `value` prop to accept what the component
  already normalizes.

  The prop was typed `CollectionItemDropdownValue | null`, but the normalization
  memo also handles a raw key (`string | number`), a JSON string, and a resolved
  item object. Under a strict consumer tsconfig the declared type narrowed
  `typeof value === 'string'` to `never`, so `value.trim()` failed to compile with
  `TS2339: Property 'trim' does not exist on type 'never'` — which broke
  `pnpm build` for `@buildpad/ui-interfaces` and, with it, every CI publish run
  since 1.9.2. Runtime behaviour is unchanged; only the declaration now matches
  the implementation.

- 2e6bee7: Fix the file library picker and file thumbnails across the file interfaces.

  **The library picker's search box did nothing.** `Upload`'s fetch effect
  deliberately excluded the search term from its dependencies
  (`}, [libraryOpen]); // Only trigger on libraryOpen change, not on search`), so
  typing updated the input and re-rendered but never refetched, and there was no
  client-side filtering either — the term had no effect through any path. Search is
  now a real fetch dependency, debounced 300ms via `useDebouncedValue`, with
  filtering done server-side through the DaaS `search` parameter. A second, dormant
  copy of the fetch logic that _did_ close over the search term was only reachable
  from the open handler, which also flipped `libraryOpen`, so opening the picker
  fired two competing requests; that duplication is gone.

  **Thumbnails requested a preset DaaS ignores.** `?key=system-small-cover` (and
  `system-large-*`) is silently discarded by DaaS, which then streams the
  **full-size original** — so no resizing happened and the browser downloaded
  multi-megabyte images to paint 40–120px squares. All asset URLs now pass explicit
  `width`/`height`/`fit` transform params, which do resize. In `FileImage` this was
  worse than wasteful: originals were base64-encoded behind a 5 MB guard, so a
  large photo reported "Image too large to preview" for an image rendering at
  220px.

  **Files were drawn as folders.** Every non-image fell back to `IconFolderOpen`,
  and `Files` rendered `IconFolder` for _every_ attached file with no thumbnail at
  all — videos, audio, PDFs and Markdown all looked like directories. Thumbnails
  now fall back to a per-category icon (image / video / audio / document / archive /
  code) matching `FileCard` in `@buildpad/ui-files`, and never to a folder glyph.
  The fallback also triggers on image load failure, so a file record whose binary is
  missing from storage still shows what kind of file it is instead of a broken
  image.

  **New exports, one shared picker.** The browser is extracted as
  `LibraryPickerModal` and the thumbnail as `FileThumbnail` (both exported from
  `@buildpad/ui-interfaces/upload`, along with the `LibraryFolder` type). `Files`
  had its own parallel library modal; it now renders the shared one and inherits
  search, pagination, thumbnails and layouts. The picker gains:

  - pagination with a page-size selector (12/24/48/96) and a result count
  - grid and list layouts, toggled by an icon control with visually-hidden labels
  - optional folder browsing with a breadcrumb, enabled by passing the new
    `onFetchLibraryFolders` prop (omit it for the previous flat library — no folder
    UI is rendered). `File`, `FileImage` and `Files` wire it through `useFolders`.
  - a distinct error state — a failed fetch previously rendered as an innocuous
    "No files found", hiding permission problems
  - keyboard-operable tiles (`role="button"`, Enter/Space) and a token-based focus
    ring
  - cancellation of superseded requests, so a slow earlier response can no longer
    overwrite a newer one

  New `Upload` props: `libraryPageSize`, `libraryDefaultView`,
  `onFetchLibraryFolders`.

  **Pagination no longer invents pages.** DaaS cannot report a _filtered_ total:
  `meta.total_count` is always the unfiltered collection count, `meta.filter_count`
  only ever equals the number of rows in the current page, and `aggregate[count]`
  is ignored. Trusting it produced clickable pages that were always empty — in
  `FileManager`, searching a 32-file library returned 18 rows but rendered a second
  page from `ceil(32/24)`. Note this also affects the folder root, which is itself a
  filtered query (`folder._null`). Both surfaces now only show a numeric total when
  nothing narrows the query: `LibraryPickerModal` falls back to Prev/Next, and
  `FileManager` derives its page count from observation (a full page implies at
  least one more, a short page is the last), so the pager may understate how many
  pages exist until you walk forward but never offers one that isn't there. Both
  step back automatically if a page comes back empty, which also covers deleting
  the last item on a page. `FileManager` gains a result count that omits the total
  while filtering rather than displaying a wrong one.

  **Registry metadata.** Three pre-existing declaration gaps that would break
  `buildpad add` installs: `file` and `file-image` import `@buildpad/hooks` and
  `@mantine/notifications` without declaring them, and `files` imports
  `@buildpad/utils` undeclared. `upload` also now declares its `types` lib
  dependency and its `@mantine/hooks` / `@mantine/notifications` /
  `@tabler/icons-react` packages.

  `File` now uses the shared `formatFileSize` from `@buildpad/types` instead of a
  local copy, so sizes render as `1.5 KB` / `0 B` rather than `1.5 KB` / `0 Bytes`.

- Updated dependencies [5981327]
  - @buildpad/types@1.10.0
  - @buildpad/services@1.10.0
  - @buildpad/hooks@1.10.0
  - @buildpad/ui-collections@1.10.0
  - @buildpad/utils@1.10.0
  - @buildpad/ui-form@1.10.0

## 1.9.3

### Patch Changes

- Updated dependencies [3c55e13]
  - @buildpad/ui-collections@1.9.3
  - @buildpad/ui-form@1.9.3
  - @buildpad/hooks@1.9.3
  - @buildpad/services@1.9.3
  - @buildpad/types@1.9.3
  - @buildpad/utils@1.9.3

## 1.9.2

### Patch Changes

- 0a7e18d: Resolve vertical scrolling issues on collections table and height/scroll-sync bugs on code input editor.
- Updated dependencies [0a7e18d]
  - @buildpad/ui-collections@1.9.2
  - @buildpad/ui-form@1.9.2
  - @buildpad/hooks@1.9.2
  - @buildpad/services@1.9.2
  - @buildpad/types@1.9.2
  - @buildpad/utils@1.9.2

## 1.9.1

### Patch Changes

- a453388: RichTextMarkdown: fix a crash when opening Source mode — react-textarea-autosize (behind Mantine's `autosize` Textarea) rejects `style.minHeight`; the height floor now comes from `minRows` alone. This fix was part of the Source-mode branch but missed the 1.9.0 merge window.
  - @buildpad/ui-form@1.9.1
  - @buildpad/ui-collections@1.9.1
  - @buildpad/hooks@1.9.1
  - @buildpad/services@1.9.1
  - @buildpad/types@1.9.1
  - @buildpad/utils@1.9.1

## 1.9.0

### Minor Changes

- 5bf4320: RichTextMarkdown: replace the rendered "Preview" toggle with an editable raw-Markdown "Source" mode. The WYSIWYG editor renders Markdown as you type (it is the preview), which made a separate Preview mode redundant and confusing. Source mode shows the underlying Markdown in a monospace textarea; edits flow through `onChange` immediately and re-parse into the rich editor when switching back. The `previewFont` prop is deprecated (kept for type compatibility, no effect).

### Patch Changes

- @buildpad/ui-form@1.9.0
- @buildpad/ui-collections@1.9.0
- @buildpad/hooks@1.9.0
- @buildpad/services@1.9.0
- @buildpad/types@1.9.0
- @buildpad/utils@1.9.0

## 1.8.1

### Patch Changes

- @buildpad/hooks@1.8.1
- @buildpad/services@1.8.1
- @buildpad/types@1.8.1
- @buildpad/ui-collections@1.8.1
- @buildpad/ui-form@1.8.1
- @buildpad/utils@1.8.1

## 1.8.0

### Minor Changes

- 5c1000a: RichTextMarkdown now persists and round-trips Markdown instead of HTML. It parses the `value` prop as Markdown on load, serializes the document back to Markdown through `onChange`, and renders the preview from Markdown. Adds GFM table support so tables round-trip as real table nodes (the toolbar "table" action now inserts a table node), and reinterprets Markdown source pasted from a rendered code fence instead of trapping the whole document in a single code block.

### Patch Changes

- @buildpad/ui-form@1.8.0
- @buildpad/ui-collections@1.8.0
- @buildpad/hooks@1.8.0
- @buildpad/services@1.8.0
- @buildpad/types@1.8.0
- @buildpad/utils@1.8.0

## 1.7.0

### Minor Changes

- 6db435b: Custom permission editing for `system-permissions`: the matrix's "Use Custom"
  menu item (previously a stub) now opens a tabbed `PermissionDetailModal` with
  action-dependent tabs — Item Permissions (Directus-filter JSON with dynamic
  variables and relational-limitation warnings), Field Permissions (checkbox
  field list with `['*']` semantics, PK/alias badges, app-minimal locking),
  Field Validation, and Field Presets (JSON editors with examples). Edits flow
  through the existing `PermissionAlterations` model and are persisted by the
  host form's Save — closing the last feature-parity gap with the buildpad-daas
  policies admin. Also fixes `getPermissionLevel` to report presets-only
  permissions as `custom`, exports `APP_ACCESS_MINIMAL_PERMISSIONS`, and adds
  `fieldsByCollection`/`relations` injection props plus ported filter
  types/utils (`parseFilterToNodes`, `nodesToFilter`, operator sets) and cached
  field/relation metadata fetchers. Also removes a double border on the matrix
  under themes that default `Table` to `withTableBorder: true` (the generated app
  theme and enterprise Storybook) — the matrix `Table` now opts out, matching the
  `Paper`-wrapped card edge like the other module tables.
- e563c73: Reuse consolidation and error surfacing from the ui-users conventions audit:

  - `IconDisplay` moves into `@buildpad/ui-interfaces/select-icon`, driven by
    `SelectIcon`'s full ~190-name icon map (previously ui-users shipped its own
    18-name copy, so most picked icons fell back to a generic glyph in the
    roles/policies lists). The map and picker also gain the security/identity
    names (`shield`, `verified_user`, `admin_panel_settings`, `policy`, `key`,
    `badge`, `supervised_user_circle`, …) under a new "Security & Identity"
    category — including the daas default role/policy icons, which were
    previously not pickable. ui-users re-exports `IconDisplay` unchanged.
  - `SystemToken` gains an optional `generate` prop (custom sync/async token
    producer replacing the `/api/utils/random/string` call),
    `data-lpignore`/`data-1p-ignore` password-manager suppression, daas wording
    ("Value Securely Saved", the copy-once notice), and copy feedback via
    notifications. ui-users' `TokenInput` is now a thin wrapper over it
    (client-side `generateToken()`), replacing the previous parallel port;
    `users-management` gains a `system-token` registry dependency.
  - The three list managers now share extracted chrome: `SearchInput`,
    `ListFooter` (owns the totalCount/totalPages footer gates), `ListEmptyState`,
    and `RowActionsMenu` — all exported and registry-listed.
  - Error surfacing: a failed list load renders a distinct "Failed to load …"
    state plus a red notification instead of masquerading as "no data yet", and
    a failed row delete toasts and keeps the confirm dialog open for retry.
  - Design-system compliance: `SystemToken` scopes its monospace face to the
    input element via `styles={{ input }}` — the previous root-level `style`
    leaked monospace into the label/description while the design-system theme's
    own TextInput input override forced the input back to sans (the exact
    inverse of intended). Scheme-static grays swapped for semantic tokens:
    `--mantine-color-default-border` (list footers, matching ui-collections),
    `--mantine-color-dimmed` (empty-state/count/key icons), and
    `--mantine-color-error` (load-failure icon).

### Patch Changes

- Updated dependencies [c6dd470]
- Updated dependencies [c6dd470]
- Updated dependencies [90dc795]
  - @buildpad/ui-collections@1.8.0
  - @buildpad/hooks@1.8.0
  - @buildpad/types@1.8.0
  - @buildpad/ui-form@1.8.0
  - @buildpad/services@1.8.0
  - @buildpad/utils@1.8.0

## 1.6.0

### Patch Changes

- @buildpad/hooks@1.6.0
- @buildpad/services@1.6.0
- @buildpad/types@1.6.0
- @buildpad/ui-collections@1.6.0
- @buildpad/ui-form@1.6.0
- @buildpad/utils@1.6.0

## 1.5.0

### Patch Changes

- Updated dependencies [94604c9]
- Updated dependencies [94604c9]
  - @buildpad/hooks@1.5.0
  - @buildpad/ui-collections@1.5.0
  - @buildpad/ui-form@1.5.0
  - @buildpad/services@1.5.0
  - @buildpad/types@1.5.0
  - @buildpad/utils@1.5.0

## 1.4.1

### Patch Changes

- Updated dependencies
  - @buildpad/services@1.4.1
  - @buildpad/hooks@1.4.1
  - @buildpad/ui-collections@1.4.1
  - @buildpad/ui-form@1.4.1
  - @buildpad/types@1.4.1
  - @buildpad/utils@1.4.1

## 1.4.0

### Patch Changes

- Released in lockstep; no functional changes.

## 1.3.1

### Patch Changes

- Rich-text components (`rich-text-html`, `rich-text-markdown`) now import `@mantine/tiptap/styles.css` so the editor is styled when used.

## 1.3.0

### Patch Changes

- Released in lockstep; no functional changes.

## 1.2.0

### Patch Changes

- Styling refinements across interface components (input-hash, system-token, map, shared stories).

## 1.1.0

### Minor Changes

- **Version realignment to 1.x.** Consumer manifests written before per-package versioning recorded component versions as `1.0.0`, while packages were versioned `0.1.x`–`0.2.0` — so `npx buildpad outdated` could never detect updates (`1.0.0 >= 0.2.0`). All packages now release in lockstep from `1.1.0` so the upgrade mechanism works for every existing install.

### Patch Changes

- `Input`: the text branch now coerces non-string primitives via `String(value)` instead of rendering an empty input, so numeric values display correctly.
- `InputCode`: non-string values (arrays/objects from `json`/`csv` fields) are normalized to pretty-printed JSON instead of crashing with `.split is not a function`; for structured fields (`type` json/csv or `language="json"`), valid JSON edits emit the parsed value so the stored type is preserved on save, while invalid JSON mid-edit stays editable and emits the raw string. `InputCodeProps.value`/`onChange` widen to `unknown`.
- `SelectDropdownM2O`: option selection and active-option comparison now use the relation's target field (`relatedPrimaryKeyField.field`) instead of unconditionally `item.id`, so relations targeting a unique non-PK column (e.g. a `uri_path`) save and highlight correctly.

## 0.2.0

### Patch Changes

- Established per-package semver baseline. This package now carries its own independent version tracked via Changesets. Future releases will record component-level changes here so `npx buildpad outdated` and `npx buildpad changelog` can surface the relevant diff.

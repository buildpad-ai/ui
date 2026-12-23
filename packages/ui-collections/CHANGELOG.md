# @buildpad/ui-collections

## 3.13.0

### Minor Changes

- d533605: Form builder: close the gaps found against the SG Enable requests. Additive; existing forms render and publish as before on a backend without the new Engine endpoints.

  - **Effective rights from the Engine (FB-12)**: `DynamicForm access="auto"` asks `GET /api/permissions/me/:collection/:id` per item and per field (`fetchItemRights`). The browser computation from `/permissions/me` (`rightsFromAccess`) is used only when the endpoint is absent (404 without an Engine error code, or 405).
  - **Atomic publish (FB-11)**: with permission by state, `useFormVersions().publish` replaces the form's managed permission set `form:<form_key>` and creates the `fb_form_versions` row in one call, `POST /api/permissions/sets/{set_key}/apply`. Without that endpoint it falls back to the per-rule `/api/permissions` calls and returns a `non_atomic_permissions` warning, which the builder shows. `publish` also returns `atomic` and `warnings`.
  - **Email and phone (FB-02)**: new `email` form element (`EMAIL_PATTERN`); the phone's pattern is configurable in its settings (default, E.164 preset `E164_PHONE_PATTERN`, or any regular expression), with an error message for both.
  - **File limits (FB-04)**: `file_limits` (`accept`, `max_size`, `max_files`) on a file field config, edited in the field settings and passed to the `file` / `files` / `file-image` interfaces as `accept`, `maxSize`, `maxFiles`. `Upload` and `Files` refuse files outside them before upload (`checkFileLimits`).
  - **Standard collections (FB-08)**: `ensureFormCollections()` in `@buildpad/services` creates the missing standard submission collection (`fb_submissions`), `fb_form_versions` and `fb_submission_drafts`, and returns the SQL for the unique index on `fb_form_versions (form_key, version)`; the specs are in `@buildpad/utils`.
  - **Server-side validation errors (FB-09)**: a save refused with 400 `FIELD_VALIDATION_FAILED` shows each field named in `extensions.fields` next to that field (`fieldValidationErrors`).

- ce7e5dd: Form builder integrations (SG Enable batch 2). All opt-in; existing definitions render as before.

  - **Searchable fields** (FB-05/FB-08): `fb_searchable_fields` config rows plus an indexed, `type_locked` column on the shared submission collection (`createSearchableField`, `retireSearchableField`, `useSearchableFields`, `SearchableFieldsManager`); `FormBuilder searchableFields` adds a "Searchable fields" palette group whose fields are stored in their column only.
  - **Submission search** (FB-13): `SubmissionSearch` + `useSubmissionSearch` over the Engine's `POST /api/search/items` (filter builder on searchable fields, sort, paging, skipped sources).
  - **Parent/child** (FB-10): `parent_link` on a definition (builder "Integrations" tab), `DynamicForm parentId` pre-fills the read-only parent field, `RelatedForms` / `useRelatedForms` list children.
  - **API integration groups** (FB-03): `api_groups` on a definition; `DynamicForm` renders a button per group that calls `POST /api/form-actions/{service}` and writes back only the group's fields (`CollectionForm` gains a `valuesPatch` prop).
  - **Config transport** (FB-15): `markConfigCollections`, `FB_CONFIG_COLLECTIONS`, `configCollectionMeta` mark `fb_form_versions` / `fb_searchable_fields` as config collections.

- 4fa068e: Form builder: published versions, submission drafts, read-only/print view and permission by workflow state. All opt-in; existing `fb_definitions` render exactly as before.

  - **Versions**: `useFormVersions().publish` freezes the draft as an immutable numbered version (with effective date) in `fb_form_versions`; the draft stays editable. Publishing is refused (`FormPublishRefusedError`) when a column-stored field is missing from the collection or changed type since the last version. `DynamicForm` gains `version` (`'current' | 'draft' | n`) and `FormVersionsPanel` lists versions.
  - **Drafts + stamping**: `DynamicForm enableDrafts` saves a partly-filled submission without validation (`fb_submission_drafts`, via `useFormSubmissionDrafts`); submissions are stamped with form key and version into `fb_form_key` / `fb_form_version` when those columns exist.
  - **Read-only / print**: `DynamicForm readOnly` and `FormPrintView` render a submission from the version it was filled on.
  - **Permission by state**: a form can name its workflow and a state × role table (`StatePermissionsEditor`); publishing creates/updates read/update permission rules filtered on the status column via the permissions API. Only rules it made are changed; a hand-written rule is reported as a conflict, never widened.

- 0f2de67: SG Enable feedback (WFB-F7751F, WFB-21746D, WFB-F99B68, WFB-FD67FE):

  - forms-routes: `/forms/[id]/submissions` (the form's responses, filtered on its stamped form key, newest first) and `/forms/[id]/submissions/[itemId]` (CollectionForm + RevisionHistory); "Submissions" on the form list and the edit page. `buildSubmissionListConfig` in form-builder. `CollectionList` takes `defaultSort`.
  - workflows-routes: the workflow page links to its instances (`/workflow-instances?workflow=<id>`, `WorkflowInstancesManager workflowId`, Engine `workflow_id`) and to the submissions of each assigned collection.
  - API integration group: plain "Service to call" label/help/empty state; the picker shows each service's readable name and description with the key below (`fetchFormActionServiceOptions`, `useFormActionServices().options`).
  - StatePermissionsEditor: reads the target collection's workflow assignment, pre-selects its workflow, warns on a mismatch (with "Use <workflow>"), offers "Create workflow assignment" when there is none; plain records/assignee help; state and team columns are pickers of real columns with plain labels, team pickers only for "My team"; a state column that is not a column of the collection is an error and blocks saving.
  - Submissions list: the title field first, then state, "Submitted" (local date-time; `date_created` / `created_at` / `submitted_at`), "Submitted by" (user name, not the id), the next form fields and the id last; newest first by the submitted date. `CollectionList` takes `fieldLabels`.

- f553907: Optimistic locking and history (FB-08). `apiRequest` takes `onResponse`; `ItemsService.readOne`/`updateOne` take `{ onEtag }` and `updateOne` `{ ifMatch }`. `CollectionForm` (and so `DynamicForm`) sends the loaded `ETag` as `If-Match` when the backend gave one; a 409 shows "someone else changed this record" with a reload that keeps the user's edits over the latest row. New `RevisionHistory` component (registry `revision-history`) lists an item's revisions with who/when/action/changed fields.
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
- Updated dependencies [ac3caba]
- Updated dependencies [30d34eb]
  - @buildpad/types@3.13.0
  - @buildpad/utils@3.13.0
  - @buildpad/ui-form@3.13.0
  - @buildpad/services@3.13.0
  - @buildpad/ui-table@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [edd6248]
  - @buildpad/services@3.12.0
  - @buildpad/ui-table@3.12.0
  - @buildpad/types@3.12.0
  - @buildpad/ui-form@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Minor Changes

- 7edf911: `CollectionList` offers the audit fields again. `date_created`, `date_updated`, `user_created` and `user_updated` were dropped from the field list entirely, so they could never be added as a column under **Add field**, filtered on or sorted by. They are now in the field list like any other field, and are still left out when the list picks its first five default columns.

### Patch Changes

- @buildpad/services@3.11.0
- @buildpad/types@3.11.0
- @buildpad/ui-form@3.11.0
- @buildpad/ui-table@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/services@3.10.0
- @buildpad/types@3.10.0
- @buildpad/ui-form@3.10.0
- @buildpad/ui-table@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/services@3.9.0
- @buildpad/types@3.9.0
- @buildpad/ui-form@3.9.0
- @buildpad/ui-table@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0
  - @buildpad/ui-table@3.8.0
  - @buildpad/types@3.8.0
  - @buildpad/ui-form@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/services@3.7.0
  - @buildpad/ui-table@3.7.0
  - @buildpad/types@3.7.0
  - @buildpad/ui-form@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [4b2e73f]
  - @buildpad/utils@3.6.0
  - @buildpad/services@3.6.0
  - @buildpad/ui-table@3.6.0
  - @buildpad/types@3.6.0
  - @buildpad/ui-form@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/services@3.5.2
- @buildpad/types@3.5.2
- @buildpad/ui-form@3.5.2
- @buildpad/ui-table@3.5.2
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
  - @buildpad/ui-form@3.5.1
  - @buildpad/ui-table@3.5.1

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
  - @buildpad/ui-form@3.5.0
  - @buildpad/services@3.5.0
  - @buildpad/types@3.5.0
  - @buildpad/ui-table@3.5.0
  - @buildpad/utils@3.5.0

## 3.4.1

### Patch Changes

- @buildpad/services@3.4.1
- @buildpad/types@3.4.1
- @buildpad/ui-form@3.4.1
- @buildpad/ui-table@3.4.1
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
  - @buildpad/ui-form@3.4.0
  - @buildpad/services@3.4.0
  - @buildpad/ui-table@3.4.0
  - @buildpad/types@3.4.0

## 3.3.0

### Minor Changes

- ae0595d: `CollectionForm`: a load that was superseded no longer applies its result, and a host re-render with the same props no longer starts a load.

  The form loads its fields, permissions and (when editing) its item in an effect. When that effect ran again before the load had finished, the earlier load was left to finish on its own, and each one reset the form when it answered. The effect ran again:

  - on every mount in a host that runs React strict mode (development builds only; the Next.js App Router does by default);
  - when the host changed `collection`, `id` or `mode`;
  - on every re-render of a host that passes `defaultValues`, `excludeFields`, `includeFields` or `definition` as an inline literal, because each render gave the form a new object. `ListO2M` does for the form in its modal, and `ListM2M` for the junction forms in its drawer.

  What changes for a user:

  - **What was typed is kept.** With two loads in flight the form was drawn by the first answer and reset by the second: a name typed in between was emptied, and Create then saved an item without it. It needed a backend slow enough for the two answers to arrive apart.
  - **The form shows the item of the `id` it was given.** An item opened and replaced by another before it had loaded was drawn over the second one when it answered last.
  - **An `id` that returns to an item while another was loading loads that item again.** The form kept the guard of the earlier load, loaded nothing, and showed the other item when it answered.

  How:

  - A superseded load stops at its next step: it sets no state, reports no error and leaves the loading overlay to the load that replaced it. Under strict mode the form is drawn once, by the second load.
  - `defaultValues`, `excludeFields`, `includeFields` and `definition` are compared by content (arrays and plain objects member by member, dates by time, anything else by identity). A new object with the same content is not a change, so a host that re-renders while the form is loading neither starts a second load nor cancels the first. A change of content while the form is loading still starts the load again with the new values; after the form has loaded it is ignored, as before.

  No prop, callback or test id changes.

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
  - @buildpad/ui-table@3.3.0
  - @buildpad/ui-form@3.3.0
  - @buildpad/utils@3.3.0
  - @buildpad/types@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [1fc676e]
  - @buildpad/utils@3.2.0
  - @buildpad/services@3.2.0
  - @buildpad/ui-table@3.2.0
  - @buildpad/types@3.2.0
  - @buildpad/ui-form@3.2.0

## 3.1.0

### Patch Changes

- Updated dependencies [45feba0]
- Updated dependencies [dca3742]
  - @buildpad/types@3.1.0
  - @buildpad/utils@3.1.0
  - @buildpad/ui-form@3.1.0
  - @buildpad/services@3.1.0
  - @buildpad/ui-table@3.1.0

## 3.0.0

### Major Changes

- 037ea05: `CollectionsRelationalProvider` moves to its own module, `components/ui/collections-relational-provider.tsx` (a new file of the `collection-form` entry; still re-exported from `collection-form` and the package barrel). It now loads CollectionForm, CollectionList and VForm on demand (React.lazy), so a layout can wrap every page in it without bundling the form system. Its built-ins are passed as `defaults`: a bare provider nested under an app-level `RelationalUIProvider` / `CollectionsRelationalProvider` keeps the app's components instead of overriding them; its `components` prop still wins.
- 37df067: `collection-form`, `collection-list`, `list-m2a`'s `JunctionItemForm` and the relation hooks read interface ids through the interface manifest's predicates instead of their own id lists. Each accepts exactly the ids it accepted before:

  - `CollectionForm` and `CollectionList`: their two copies of `NON_FLAT_RELATIONAL_SPECIALS` + `NON_FLAT_RELATIONAL_INTERFACES` became one utils helper, `isNonFlatRelationalField()` (an m2a/m2m/o2m special, or the list-o2m/list-m2m/list-m2a interfaces); the two `selfPersistingInterfaces` sets became `isSelfPersistingInterface()` (files); the alias-field presentation check became `isRenderedPresentationInterface()` (presentation-divider, presentation-notice).
  - `JunctionItemForm` keeps any `presentation-*` alias field through `isPresentationLikeInterface()`.
  - `useRelationO2M`, `useRelationM2M` and `useRelationM2A` check the field through `isRelationListInterface()` (`one-to-many` is still accepted by `useRelationO2M`).

  These files import the predicates from the utils barrel (`@/lib/buildpad/utils`), so they need the 3.0 utils lib, which the 3.0 `buildpad upgrade` brings along with them.

  The `hooks` lib module now declares `utils` in its `internalDependencies` (registry metadata only; no file moves). Its sources import `@buildpad/utils` directly, and until now `utils` was reachable only through `services`. Installing `hooks` behaves the same, because `services` already pulled `utils` in.

- 60ae923: Break the ui-form → ui-interfaces → ui-collections → ui-form package cycle with a relational UI context.

  - New lib file `lib/buildpad/services/relational-ui-context.tsx` (`@buildpad/services/relational-ui-context`): `RelationalUIProvider`, `useRelationalUI`, `mergeRelationalUI`, `missingRelationalUI` and structural slot types for `CollectionForm`, `CollectionList` and `FormRenderer` (VForm). Nested providers merge; `defaults` only fill slots nothing above supplies. Also re-exported from the services barrel.
  - `ListO2M`, `ListM2M`, `ListM2A` and `JunctionItemForm` no longer import `@buildpad/ui-collections` / `@buildpad/ui-form`. They take those components from a new optional `components` prop, then the relational provider, and render each in its own Suspense boundary (new `components/ui/list-m2a/relational-slots.tsx`). With no provider they render a translated alert (`interfaces.relationalUI`, en + id) and hide the create / select / edit actions whose dialog component is missing; listing, removing and reordering still work.
  - `CollectionForm` supplies `{ CollectionForm, CollectionList (React.lazy), FormRenderer: VForm }` to the fields it renders; `VForm` supplies `{ FormRenderer: VForm }`. Both only fill slots a provider above did not choose. `collection-form` now declares `collection-list` as a registry dependency.
  - New `CollectionsRelationalProvider` (exported from `collection-form`) for standalone relational interfaces and standalone `VForm`s with relational fields. The CLI's `/content` layout template and `FormPreview`'s offline VForm use it.
  - Standalone `<ListO2M>` / `<ListM2M>` / `<ListM2A>` and plain `<VForm>`s with relational fields must now be wrapped in a provider (or given `components`) to create, select or edit related items. See docs/MIGRATION-3.0.md.
  - Monorepo: `@buildpad/ui-interfaces` drops its peer/dev dependencies on `@buildpad/ui-collections` and `@buildpad/ui-form`; the root build is utils first, then `pnpm -r build`; `packages/ui-collections/dist` is no longer committed; `pnpm graph:check` allows no package cycle.

### Patch Changes

- Updated dependencies [9544e24]
- Updated dependencies [eddcba0]
- Updated dependencies [443b901]
- Updated dependencies [60ae923]
- Updated dependencies [b4030ca]
- Updated dependencies [3fd3c13]
- Updated dependencies [5147727]
- Updated dependencies [42ab7ff]
  - @buildpad/utils@3.0.0
  - @buildpad/services@3.0.0
  - @buildpad/ui-form@3.0.0
  - @buildpad/types@3.0.0
  - @buildpad/ui-table@3.0.0

## 2.6.0

### Patch Changes

- Updated dependencies [aa26d2b]
  - @buildpad/utils@2.6.0
  - @buildpad/services@2.6.0
  - @buildpad/ui-table@2.6.0
  - @buildpad/types@2.6.0
  - @buildpad/ui-form@2.6.0

## 2.5.0

### Patch Changes

- Updated dependencies [43ab7af]
  - @buildpad/ui-form@2.5.0
  - @buildpad/services@2.5.0
  - @buildpad/types@2.5.0
  - @buildpad/ui-table@2.5.0
  - @buildpad/utils@2.5.0

## 2.4.0

### Minor Changes

- f9bc63d: CollectionList: add an opt-in `exactCount` prop, and use it for the relation pickers.

  The list fetch relies on the server's default `estimated` count mode, which is cheap but can report a wildly inflated total on a full first page when the table has stale or absent `ANALYZE` statistics — small, rarely-mutated collections are exactly what autovacuum's threshold skips. The server reconciles an _under_-count as soon as a page contradicts it, but an over-count on a full page is only a lower bound, so nothing corrects it until pagination reaches a short page. The visible symptom is a pager offering pages that hold nothing.

  `exactCount` (default `false`) sends `count=exact`, which makes the server return a real count with `meta.total_estimated: false` — the flag `CollectionList` already pins on. It stays off for primary collection views, where `estimated` is what keeps the component cheap.

  The "Add Existing" pickers in `ListM2M`, `ListO2M` and `ListM2A` opt in: they are always small, human-browsed modals, so a real count is worth the marginal cost.

- c839db2: CollectionList: bulk actions receive the selected rows as `selectedRows`, including rows selected before a page, search or filter change.

  `selectedRows` held the selection's primary keys cast as rows, so the "Add Existing" picker in `ListM2M` linked items without their display data and showed each one as a "NEW" row with no label. The list now keeps the selected rows themselves, in the same order as `selectedIds`.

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

- Updated dependencies [eec0a9e]
  - @buildpad/services@2.4.0
  - @buildpad/types@2.4.0
  - @buildpad/ui-form@2.4.0
  - @buildpad/ui-table@2.4.0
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
  - @buildpad/ui-form@2.3.0
  - @buildpad/ui-table@2.3.0
  - @buildpad/types@2.3.0

## 2.2.0

### Patch Changes

- @buildpad/ui-table@2.2.0
- @buildpad/services@2.2.0
- @buildpad/types@2.2.0
- @buildpad/ui-form@2.2.0
- @buildpad/utils@2.2.0

## 2.1.0

### Minor Changes

- 02324ef: CollectionForm: don't strip a manually-entered primary key just because it's named "id".

  `SYSTEM_FIELDS`/`READ_ONLY_FIELDS` matched the primary key purely by name (`"id"`), so a collection whose PK type is a manually-entered string (`schema.is_primary_key: true`, `has_auto_increment: false`, no `uuid` special) had its `id` field silently dropped from the create/edit form and stripped from the save payload — even though the DaaS admin explicitly configured it as user-supplied. On create this produced a NOT NULL constraint violation on the PK column; in a collection where the PK is the only non-system field, it left a permanently empty form ("No editable fields found") with a permanently disabled submit button.

  The resolved PK is now only treated as system-managed when it is actually generated — a manually-entered PK stays visible, writable, and part of the create/update payload, and edits to it now count toward `hasEdits`. Other system fields (`user_created`, `user_updated`, `date_created`, `date_updated`, `sort`) are unaffected.

  The classification defaults to "generated" and requires positive evidence that a user has to type the value: `has_auto_increment`, a `uuid` type or special, a DB-side `default_value` (`gen_random_uuid()`, `nextval(...)` — these report `has_auto_increment: false`), or `meta.readonly`. Defaulting the other way misclassifies every shape not enumerated, and because the field filter has no `meta.hidden` check, `SYSTEM_FIELDS` is the only thing keeping `id` off the form — so a miss puts a stray `id` control on the create form. In particular the baseline `id` that `createCollection` writes is a uuid with `has_auto_increment: false` and no `meta.special`, so a narrower test would have surfaced it on every collection created through Buildpad's own flow.

### Patch Changes

- @buildpad/services@2.1.0
- @buildpad/types@2.1.0
- @buildpad/ui-form@2.1.0
- @buildpad/ui-table@2.1.0
- @buildpad/utils@2.1.0

## 2.0.0

### Patch Changes

- @buildpad/services@2.0.0
- @buildpad/types@2.0.0
- @buildpad/ui-form@2.0.0
- @buildpad/ui-table@2.0.0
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

- 565448a: Modal CollectionForm submits stay contained, and ListO2M's Create New no longer pre-fills the '+' placeholder as the child's FK.

  - CollectionForm's submit handler now stops propagation: callers render it inside a portaled Mantine Modal, and React bubbles the synthetic submit along the component tree — so saving the inner form also submitted an ancestor page form with its stale changeset.
  - ListO2M only pre-fills the reverse FK default when the parent is actually saved; for an unsaved parent ('+' placeholder) the link is staged into the changeset on save, as before — but the literal "+" no longer leaks into the created child's FK field.

- c6db1e6: CollectionForm's edit fetch no longer requests O2M/M2M/M2A fields bare.

  readOne(id) with no fields argument fell back to the backend's select-everything default, which includes relational alias fields bare — some DaaS backends 500 resolving these without explicit nested syntax, making the edit form unopenable for any collection with such a field (confirmed against a live instance: fields=id,title succeeds, fields=\* 500s on a pages record with an M2A blocks field). The fetch now passes an explicit fields list built from editableFields with O2M/M2M/M2A fields excluded (matched by meta.special or interface, same signal as CollectionList; M2O keeps its real FK column) and the primary key force-included. The relational interfaces load their own data via their hooks, so nothing is lost.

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

- ddbc1bd: CollectionList: resolve select/radio/multi-select values to their configured choice label (S8.3).

  `fieldTypeRenderCell` had no case for a choice-authoring field's `meta.options.choices` — a scalar select-dropdown/radio field showed its raw stored value (e.g. `"draft"` instead of the configured label `"Draft"`), and an array/csv-stored multi-select value fell through to the generic JSON-badge case, showing a content-less `"JSON"` badge instead of the selected labels. Now resolves scalar and array values through the field's choices, falling back to the raw value only when no configured choice matches.

  The resolution dispatches on the field's **interface**, a different axis from the column type the rest of `fieldTypeRenderCell` switches on, so it runs ahead of the type chain rather than inside it: `select-dropdown` is declared for `integer`, `bigInteger`, `float` and `decimal` as well as `string`, and from inside the chain a numeric choice field never reached it — the numeric branch re-formatted the value through `toLocaleString()`, so a choice valued `1000` rendered as `"1,000"`: neither its label nor its stored value. A field is treated as a choice field only when its interface is one of `CHOICE_INTERFACES`, so a non-choice field that happens to carry `options.choices` keeps its own rendering, and an unresolvable `json` payload keeps its JSON badge.

  `@buildpad/utils` gains `resolveChoiceLabel`, `parseChoiceValues` and `splitCsvValue`. Matching a stored value against a choice, and reading the three shapes a multi-select is persisted in (a real array, a JSON array still encoded as a string, and csv), are shared rules rather than list-rendering details — the form and the list have to agree on what a stored value means. `resolveChoiceLabel` matches exactly before falling back to a stringified comparison, so a value stored as `1` resolves to the choice authored as `1` and not to an earlier one authored as `"1"`.

- ce313ea: CollectionList no longer strands users on pages that hold nothing when DaaS reports an estimated total.

  DaaS defaults `meta.total` to the query planner's estimate on large collections (exact below the server's row threshold), and a stale estimate can be off by hundreds of thousands of rows in either direction — measured 5,322,335 reported against 5,002,621 real rows, which made the pager offer ~32,000 empty pages. CollectionList treated the number as exact.

  - Landing on a page past the real end of the collection now steps back to the last page that exists instead of rendering an empty table beneath a footer that claims rows. The overshot page is never painted.
  - A total the server proves exact (`meta.total_estimated: false` — sent by DaaS from v0.1.93) is pinned for the current query, so later estimated responses cannot resurrect the phantom page buttons the server already disproved. The pin clears whenever the matching set changes (collection, search, filters, archive mode), on deletes through the list, and on manual refresh. Against a server that never sends the flag, behavior is unchanged.
  - Responses are guarded by a per-call request id, so an out-of-order response from a superseded load can no longer overwrite fresher state — which matters more now that a response can move the page.
  - A non-finite `meta.total` falls back to counting the received rows instead of feeding NaN into the page math.

- d38d37c: CollectionList no longer requests O2M/M2M/M2A fields as bare columns.

  The default-visible-fields filter only excluded fields whose column type is "alias", but some DaaS backends report the physical type (e.g. text) for relational fields — their bare name then landed in the list view's fields= query and 500'd the backend ("column pages_blocks_1.undefined does not exist"). Fields are now also excluded when meta.special contains m2a/m2m/o2m or the interface is list-m2a/m2m/o2m — the backend-agnostic signal, same policy as CollectionForm's edit-fetch exclusion. M2O fields keep their real FK column and remain visible.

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

- 1226ec5: ListM2M: resolve the display-template label immediately when picking or creating an item, not just after save+reload.

  Picking an item via "Add Existing" only ever staged `{ [junctionField]: { id } }` locally, so a display template referencing e.g. `name` had nothing to resolve against and rendered a blank label until the parent form was saved and the list reloaded — most visible when adding a relation on a brand-new, unsaved parent, where no reload ever happens.

  The select modal has already loaded the rows it is showing, so `BulkAction.action` now receives them alongside the selected ids (`(selectedIds, selectedRows?)` — a new optional parameter, so existing bulk actions are unaffected), and the modal's list is asked for whatever fields the display template needs. `ListM2M` passes those rows to `selectItems`, which keeps them in display-only state so the label resolves immediately, with no extra request and no await between the click and the modal closing. "Create New" does the same with the record `CollectionForm` just returned.

  The staged junction payload deliberately stays reference-only (exactly the related primary key): `CollectionForm` distinguishes "link this existing row" from "deep-create a new one" by that object carrying nothing else, so display fields must never be merged into it. A regression test in `@buildpad/hooks` now pins that contract against the same flatten logic the save path uses.

- 1523349: M2M: alias the junction PK onto `.id`, fix the junction save path, and make ListM2M refetch on a record switch.

  - **Junction updates are no longer silently dropped on save.** `CollectionForm`'s M2M flush read the junction row's PK as a hardcoded `entry.id`, while the hook keys its staged update entries by the junction's real PK column. For any junction table whose PK isn't named `id`, every staged update (reorder, junction-field edit) was skipped and the save still reported success. The junction PK is now resolved from the schema and read by name, and a key mismatch throws instead of skipping.
  - **`useRelationMultipleM2M` aliases the junction PK onto `.id` for fetched items** (previously only locally-created ones got it), so `ListM2M`'s React keys, DnD sortable ids and drag-end matching work for junctions whose PK isn't `id`. The alias is applied after local edits are overlaid (a staged edit can carry its own `id`) and falls back to the row's existing `id` when the PK column is absent from the response, rather than overwriting every row's identity with `undefined`.
  - **Staged changes are discarded when the parent record changes.** Previously they survived, so navigating between records without a remount let record 1's staged links and deletions ride onto record 2 — and saving record 2 also mutated record 1.
  - **`existingItemCount` is inferred from page fullness** instead of `meta.total_count`, which on this backend is the unfiltered collection count. It reported the whole junction table as one parent's count, which disabled drag-and-drop entirely, hid staged creates behind a bogus page count, and rendered phantom pagination.
  - **`ListM2M` refetches when `primaryKey` switches to another record** (the load-signature dedupe omitted it, so the previous record's rows stayed on screen), and clears them when switching to an unsaved parent. `refreshKey` is compared separately from the signature so a record switch that also clears `value` doesn't fire the same query twice. Page, search and selection reset on the switch, and a failed load no longer poisons the dedupe permanently.
  - **Multi-select assigns distinct sort values.** Every id in one batch previously got the same value, losing the chosen order on save.
  - **The select modal's "already linked" exclusion covers every page**, not just the loaded one — it was offering items already linked elsewhere, staging duplicate links.
  - Smaller fixes: a guarded load no longer strands the loading state, and the junction-fields form is hidden for not-yet-saved rows rather than fetching a `$new-` sentinel id.

- Updated dependencies [585362e]
- Updated dependencies [6d724ee]
- Updated dependencies [89f532b]
- Updated dependencies [c67c651]
- Updated dependencies [ddbc1bd]
- Updated dependencies [50a4057]
- Updated dependencies [08127f0]
- Updated dependencies [d5c9eee]
- Updated dependencies [577eda9]
- Updated dependencies [4026571]
  - @buildpad/utils@1.11.1
  - @buildpad/ui-form@1.11.1
  - @buildpad/ui-table@1.11.1
  - @buildpad/services@1.11.1
  - @buildpad/types@1.11.1

## 1.10.0

### Patch Changes

- Updated dependencies [5981327]
  - @buildpad/types@1.10.0
  - @buildpad/services@1.10.0
  - @buildpad/ui-table@1.10.0
  - @buildpad/utils@1.10.0
  - @buildpad/ui-form@1.10.0

## 1.9.3

### Patch Changes

- Make CollectionList pagination footer sticky horizontally and vertically when scrolling.
- 3c55e13: adjust flex property on CollectionList to prevent empty space issue
  - @buildpad/ui-form@1.9.3
  - @buildpad/services@1.9.3
  - @buildpad/types@1.9.3
  - @buildpad/ui-table@1.9.3
  - @buildpad/utils@1.9.3

## 1.9.2

### Patch Changes

- 0a7e18d: Resolve vertical scrolling issues on collections table and height/scroll-sync bugs on code input editor.
- Updated dependencies [0a7e18d]
  - @buildpad/ui-table@1.9.2
  - @buildpad/ui-form@1.9.2
  - @buildpad/services@1.9.2
  - @buildpad/types@1.9.2
  - @buildpad/utils@1.9.2

## 1.9.1

### Patch Changes

- @buildpad/ui-form@1.9.1
- @buildpad/services@1.9.1
- @buildpad/types@1.9.1
- @buildpad/ui-table@1.9.1
- @buildpad/utils@1.9.1

## 1.9.0

### Patch Changes

- @buildpad/ui-form@1.9.0
- @buildpad/services@1.9.0
- @buildpad/types@1.9.0
- @buildpad/ui-table@1.9.0
- @buildpad/utils@1.9.0

## 1.8.1

### Patch Changes

- @buildpad/services@1.8.1
- @buildpad/types@1.8.1
- @buildpad/ui-form@1.8.1
- @buildpad/ui-table@1.8.1
- @buildpad/utils@1.8.1

## 1.8.0

### Patch Changes

- @buildpad/ui-form@1.8.0
- @buildpad/services@1.8.0
- @buildpad/types@1.8.0
- @buildpad/ui-table@1.8.0
- @buildpad/utils@1.8.0

## 1.7.0

### Patch Changes

- c6dd470: `CollectionForm`'s split save button (Save + SaveOptions caret) no longer
  renders with a gap in host apps whose Mantine theme forces `Group` gap via
  `theme.components.Group.styles.root` — theme styles are applied inline and
  override the `gap={0}` prop, so the group now also sets an inline
  `style={{ gap: 0 }}`, which takes precedence over both.
- c6dd470: `CollectionList` and `CollectionForm` no longer assume every collection has an
  `id` primary key column. Both components now resolve the real PK from field
  metadata (`schema.is_primary_key`), falling back to `id`, with the
  `primaryKeyField` prop kept as an explicit override.

  Previously, on a collection whose PK is not named `id` (e.g. `code`, `sku`):

  - `CollectionList` injected `id` into the `fields` query parameter of every
    list request, so the DaaS API returned HTTP 500
    (`column <table>.id does not exist`) and the list never rendered.
  - The total record count used `aggregate[count]=id` and failed silently.
  - `CollectionForm` read the created record's key from `result.id`, breaking
    M2M relation persistence and copy-mode after create.

  `onItemClick` now also receives the item's primary key value as a second
  argument so consumers can navigate without hardcoding `item.id`.

- Updated dependencies [90dc795]
  - @buildpad/types@1.8.0
  - @buildpad/ui-form@1.8.0
  - @buildpad/ui-table@1.8.0
  - @buildpad/services@1.8.0
  - @buildpad/utils@1.8.0

## 1.6.0

### Patch Changes

- @buildpad/services@1.6.0
- @buildpad/types@1.6.0
- @buildpad/ui-form@1.6.0
- @buildpad/ui-table@1.6.0
- @buildpad/utils@1.6.0

## 1.5.0

### Patch Changes

- @buildpad/ui-table@1.5.0
- @buildpad/ui-form@1.5.0
- @buildpad/services@1.5.0
- @buildpad/types@1.5.0

## 1.4.1

### Patch Changes

- Updated dependencies
  - @buildpad/services@1.4.1
  - @buildpad/ui-form@1.4.1
  - @buildpad/ui-table@1.4.1
  - @buildpad/types@1.4.1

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

### Minor Changes

- Design-token and styling refinements across `ContentLayout`, `CollectionList`, and `ContentNavigation`.

## 1.1.0

### Minor Changes

- **Version realignment to 1.x.** Consumer manifests written before per-package versioning recorded component versions as `1.0.0`, while packages were versioned `0.1.x`–`0.2.0` — so `npx buildpad outdated` could never detect updates (`1.0.0 >= 0.2.0`). All packages now release in lockstep from `1.1.0` so the upgrade mechanism works for every existing install.

## 0.2.0

### Patch Changes

- Established per-package semver baseline. This package now carries its own independent version tracked via Changesets. Future releases will record component-level changes here so `npx buildpad outdated` and `npx buildpad changelog` can surface the relevant diff.

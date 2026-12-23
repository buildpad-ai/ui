# @buildpad/hooks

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

- abdf220: SG Enable QA fixes for state permissions and workflow screens.

  - Forms: per-policy "Editable fields" (`state_editable_fields` on the form definition, policy id -> field keys) narrows the fields of the generated update rules; absent means every form field. Read rules are unchanged.
  - Forms: admin-access and seeded policies never get generated state rules; their columns read "Not applicable" and a notice names them when a saved table includes them.
  - Forms: saved cells for states no longer in the workflow are listed with a Remove action instead of being hidden.
  - Workflows/forms: one date-time format (`formatLocalDateTime`) in the viewer's time zone with a zone hint on every workflow and form screen.
  - Workflows: parallel and opposite diagram edges bend apart so their labels do not overlap; edges are keyed by exact command names (case kept).
  - Workflows: keys such as `send_to_review` read as "Send to review" on read-only screens (`humanizeWorkflowKey`), an unreadable owning role shows "Owning team" instead of its id, and calendar pickers show calendar names.

- 30d34eb: Upstream the Engine workflow and cron surfaces first built in a Studio copy, so `buildpad add --overwrite` keeps them. All additive; nothing changes for a DaaS backend or for a workflow that does not use them.

  - **Workflows (Engine only)**: published versions and the Publish dialog (`WorkflowVersionsCard`, `WorkflowPublishModal`), per-state timers and owning role (`WorkflowTimingCard`, `WorkflowStateEngineFields`), the instance's commands, assignee and timers (`WorkflowInstanceCommandsCard`, `WorkflowInstanceAssigneeCard`, `WorkflowInstanceTimersCard`), `WorkflowInbox` and `WorkflowCalendarsManager`; remark on a command. The Assign picker lists members of the owning role only, searched on the server. New `useWorkflowCalendars` hook, inbox/claim/release/assign/versions methods on `useWorkflowInstances` / `useWorkflowDefinitions`, types in `@buildpad/types`, helpers in `@buildpad/utils` (`workflow-engine`) and the `workflowsEngine` i18n namespace.
  - **Cron**: `CronManagedBadge`; a system-managed job (`managed_by`) offers only Run Now and clone.
  - **SystemToken**: opt-in `kindChoice` / `SystemTokenKindProvider` (Data API or MCP token) and the `systemTokenKind` helpers.
  - **CollectionForm**: optional `transformChanges` to shape the fields a save writes.

### Patch Changes

- 826283d: `useFormVersions().publish`: each permission rule it creates is recorded on the draft before the next write, so a failure part way never leaves an unrecorded generated rule; a created rule that returns no id is now an error. The version number is retried on a unique-index conflict (or a duplicate seen after the create). Document a unique index on `fb_form_versions (form_key, version)`.
- 218c25e: Form drafts (FB-06): `useFormSubmissionDrafts().load(formKey, { userId })` filters on the given user id; without one it uses `$CURRENT_USER`, and if the backend refuses that in a query filter (400) it reads `/api/users/me` and filters on the id. Other errors are thrown. `DynamicForm` takes `currentUserId`, shows a draft load error on the form instead of swallowing it, shows a small "Draft saved <time>" indicator, and reports a failed delete of the draft after submit.
- a640b46: `useFormDefinitions` keeps `api_groups` and `parent_link` when it reads a definition, so a publish no longer drops them. Generated state-permission read rules also cover the submission stamp (`fb_form_key`, `fb_form_version`) when the target collection has it (`planStatePermissions({ readFields })`), so a non-admin renders the published version the record was filled on.
- 8462dce: Workflow assignments: the form has a State field picker (the target collection's string fields, `status` by default; "The workflow writes the current state into this field") and sends `state_field` on create and update; the list shows a State field column ("Not set" when empty). `createAssignment` / `updateAssignment` return the answer's `meta.warnings` as `warnings`, and the form shows them after a save. Form builder: "Start from scratch" creates the `fb_` collection with the submission stamp columns `fb_form_key` and `fb_form_version` (`formStampFieldSpecs()`), and saving a form bound to an existing collection adds whichever of them it lacks (`missingFormStampFieldSpecs`). Both columns are left out of the palette.
- 8f154eb: `useAuth` calls `<url>/api/users/me` (it stripped `/api`, so a same-origin Engine app hit the page route and got a 404, leaving `currentUserId` null).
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
  - @buildpad/types@3.13.0
  - @buildpad/utils@3.13.0
  - @buildpad/services@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [edd6248]
  - @buildpad/services@3.12.0
  - @buildpad/types@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/services@3.11.0
- @buildpad/types@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/services@3.10.0
- @buildpad/types@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/services@3.9.0
- @buildpad/types@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0
  - @buildpad/types@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/services@3.7.0
  - @buildpad/types@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [4b2e73f]
  - @buildpad/utils@3.6.0
  - @buildpad/services@3.6.0
  - @buildpad/types@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/services@3.5.2
- @buildpad/types@3.5.2
- @buildpad/utils@3.5.2

## 3.5.1

### Patch Changes

- Updated dependencies [138dd01]
  - @buildpad/types@3.5.1
  - @buildpad/utils@3.5.1
  - @buildpad/services@3.5.1

## 3.5.0

### Patch Changes

- @buildpad/services@3.5.0
- @buildpad/types@3.5.0
- @buildpad/utils@3.5.0

## 3.4.1

### Patch Changes

- @buildpad/services@3.4.1
- @buildpad/types@3.4.1
- @buildpad/utils@3.4.1

## 3.4.0

### Patch Changes

- Updated dependencies [7936cdf]
  - @buildpad/utils@3.4.0
  - @buildpad/services@3.4.0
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
  - @buildpad/utils@3.3.0
  - @buildpad/types@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [1fc676e]
  - @buildpad/utils@3.2.0
  - @buildpad/services@3.2.0
  - @buildpad/types@3.2.0

## 3.1.0

### Minor Changes

- 45feba0: Data layer for a Cron Jobs admin module: types, data hooks, form logic and translations. No components yet.

  - **Types** (`@buildpad/types`, `cron.ts`): `CronJobRecord` (a `daas_cron_jobs` row), `CronRunRecord` (a `daas_cron_history` row), `CronJobStatus`, `CronRunStatus` and `CronTriggeredBy` with their value lists, the create and update bodies (`CronJobInput`, `CronJobPatch`), `CronRunResult`, and the list shapes (`CronListResult<T>`, `CronRunListResult`). The two collection names are constants (`CRON_COLLECTIONS`); gate on `CRON_JOBS_COLLECTION` (`daas_cron_jobs`), the one name both backends check for every cron route, the history routes included.
  - On a `CronJobRecord` only `id` and `name` are certain: both backends drop a column the caller's grant withholds, `code` above all.
  - **Hooks** (`@buildpad/hooks`): `useCronJobs` (list with search and status, get, create, update, delete, clone, run) and `useCronRuns` (the runs of every job, or of one, paged by `page` or `offset`). They work against both backends through `apiRequest`, with no proxy routes: list counts are read from `count`/`totalPages` and from `meta.filter_count`/`meta.total_pages`, run counts from `meta.total`/`limit`/`offset`, `data: null` is an empty page, and the paging parameters are always sent.
  - Every method rejects with a `DaaSRequestError`. An id that is not a valid one is `notFound` on both backends (one answers 404, the other 400 `INVALID_ID`). The refusals the Next.js routes answer as a 500 are read as what they mean: a save, a delete or a run on a job that is gone is `notFound`, a save the caller's row rule refuses is `forbidden`, and code that does not compile is `invalid`.
  - `runJob` resolves when the run has ended, to `{ historyId, skipped, message }`. `skipped` is `true` when the job was already running and nothing ran; a run whose code failed still resolves, and its outcome is the history row's status.
  - `updateJob` sends a cleared description as `null`, which both backends store as no description, and `createJob` leaves a blank one out. `cloneJob` does not send a blank name.
  - **Form logic** (`@buildpad/utils`, `cron.ts`): `changedCronJobFields` builds a save from the fields the user changed, so a status changed elsewhere is not overwritten and an emptied description is sent; `cronTimezoneOptions` adds a stored timezone outside the 26 UTC offsets (`CRON_TIMEZONE_OPTIONS`) as its own option and `displayCronTimezone` labels it; `cronJobToForm` and `withheldCronJobFields` read a job answered without some of its columns; `normalizeCronTimeoutMs` and `normalizeCronMemoryLimitMb` keep a decimal out of the two integer columns; `findCronJobFormProblem` returns what refuses a save, with a code to translate; `cronJobInputFromForm` builds a create; `parseCronLogLine` takes a `[time] [LEVEL] message` log entry apart, also when the message spans several lines. `DEFAULT_CRON_CODE` and `CRON_FORM_DEFAULTS` are what a new job starts with; the default code logs the run's context and returns, which runs on both backends.
  - **Translations** (`@buildpad/utils`): a `cron` namespace with English defaults and the Indonesian catalog.

  `buildpad add hooks`, `add types` and `add utils` (and `upgrade`) install the new files.

### Patch Changes

- Updated dependencies [45feba0]
  - @buildpad/types@3.1.0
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

### Minor Changes

- 78f5d65: `parseDaaSError` reads a top-level `{ "message": "…" }` body.

  It knew `{ errors: [{ message }] }` and `{ error }` only. Both backends answer some refusals as `{ message }` — the workflow-transition 403, and the Go engine's transition envelope when it carries no `errors` — and those reached the user as the raw `API error: 403 - {"message":"…"}` string. `message` is read last, so a body that also has `errors` or `error` gives the same text as before.

- 42ab7ff: Data layer for a Workflows admin module: types, data hooks, editor logic and translations. No components yet.

  - **Types** (`@buildpad/types`, `workflow.ts`): `WorkflowDefinitionRecord`, `WorkflowAssignmentRecord`, `WorkflowInstanceRecord`, `WorkflowHistoryRecord`, the `workflow_json` document (`WorkflowJson`, `WorkflowJsonState`, `WorkflowJsonCommand` with `module_access_keys`, `sourceHandle` and `targetHandle`, `WorkflowJsonAction`), the create and update bodies, and `WorkflowListResult<T>`. The four collection names are constants (`WORKFLOW_COLLECTIONS`: `daas_wf_definition`, `daas_wf_assignment`, `daas_wf_instance`, `daas_wf_history`); gate on these, they are the names the API enforces. The older, narrower `WorkflowAssignment`, `WorkflowState` and `WorkflowInstance` types of `@buildpad/hooks`, and the workflow button's own types, are unchanged.
  - **Hooks** (`@buildpad/hooks`): `useWorkflowDefinitions` (list, load every page for a picker, get, create, update, delete), `useWorkflowAssignments` (list, get, create, update, delete) and `useWorkflowInstances` (list, get, full transition history). They work against both backends: list counts are read from `count`/`totalCount`/`totalPages` and from `meta.filter_count`/`meta.total_pages`, `data: null` is an empty page, and `page` and `limit` are always sent.
  - `WorkflowDefinitionRecord.workflow_json` is optional: both backends drop a field the caller's grant withholds, and the hooks do not put an empty machine in its place. `updateDefinition` sends a cleared description as an empty string, which both backends store (the Go engine ignores a `null` there).
  - **Typed errors** (`@buildpad/hooks`): every method of these hooks rejects with a `DaaSRequestError` whose `kind` is `notFound`, `forbidden`, `mfaRequired`, `unauthenticated`, `invalid` or `failure`, with the status, the backend's error code, and the readable message from `parseDaaSError`. A failed load is never an empty list, and a get never resolves without a record. `toDaaSRequestError`, `readDaaSListResponse`, `buildDaaSListQuery`, `readDaaSRecord` and `useDaaSRequest` are exported for other data hooks.
  - **Editor logic** (`@buildpad/utils`): `buildWorkflowCommand` and `buildWorkflowState` build what a dialog saves on top of the stored object, so keys the form has no field for (a command's `module_access_keys`) and the stored key order survive; `findWorkflowCommandProblem`, `findWorkflowStateProblem` and `findWorkflowDefinitionProblem` return what refuses a save, with a code to translate; `applyWorkflowStateSave` and `applyWorkflowCommandSave` apply a dialog's result to the document; `normalizeWorkflowJson` gives every command its `actions` and `policies` arrays; `isWorkflowFilterRule` and `parseWorkflowFilterRule` accept only an object of conditions (or none) as an assignment's filter rule. `clampPage` and `pageAfterRemoval` keep a paged list off a page that no longer exists after a delete.
  - **Translations** (`@buildpad/utils`): a `workflows` namespace with English defaults and the Indonesian catalog.

  `buildpad add hooks`, `add types` and `add utils` (and `upgrade`) install the new files.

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
  - @buildpad/types@3.0.0

## 2.6.0

### Patch Changes

- Updated dependencies [aa26d2b]
  - @buildpad/utils@2.6.0
  - @buildpad/services@2.6.0
  - @buildpad/types@2.6.0

## 2.5.0

### Patch Changes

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

- Updated dependencies [eec0a9e]
  - @buildpad/services@2.4.0
  - @buildpad/types@2.4.0
  - @buildpad/utils@2.4.0

## 2.3.0

### Minor Changes

- b799724: Internationalization, phase 2.

  **Component i18n core** (`@buildpad/utils` → `lib/buildpad/i18n/*`, `@buildpad/services`, `@buildpad/hooks`): one `BuildpadTranslations` dictionary shape with English defaults and a bundled `id` catalog, `mergeTranslations` / `interpolate` / `formatCount` (Intl.PluralRules) helpers, and `BuildpadI18nProvider` + `useBuildpadI18n()` / `useBuildpadTranslations()` for locale, direction, pinned-time-zone `formatDate`, `formatNumber` and dictionary lookup. Without a provider every component keeps its English defaults and browser formatting, so existing consumers are untouched. Precedence is component prop > provider dictionary > defaults. `ListM2M`'s `translations` module now re-exports the shared `interfaces.listM2M` namespace (same API).

  **CLI shell — every scaffolded app is locale-ready** (`@buildpad/cli`): a new `i18n` lib module (`lib/i18n/*`: locale config, Accept-Language negotiation, server-loaded dictionaries, an app `I18nProvider` that also mounts `BuildpadI18nProvider`, `useLocaleRouter()` / `useSwitchLocale()`, content-translation query helpers, `components/LanguageSwitcher.tsx`). The root layout moves to `app/[lang]/layout.tsx` (`generateStaticParams`, `notFound()` for unknown locales, `<html lang dir>`, `DirectionProvider`); every page/layout entry of `api-routes`, `content-routes`, `files-routes`, `users-routes`, `forms-routes` and `scope-routes` is retargeted under `app/[lang]/`; `middleware.ts` redirects unprefixed requests to the negotiated locale before refreshing the session; `lib/supabase/middleware.ts` gates routes with the prefix stripped; the login page, app shell (`localeHref`, `stripLocale`, dictionary `labelKey`s, a built-in `LanguageSwitcher` and a `headerActions` slot) and all route pages use the dictionary and the locale-aware router. `app/api/auth/user` gains a field-restricted `PATCH` (language, theme, first_name, last_name, avatar) proxying DaaS `/users/me`, which is what the `LanguageSwitcher` uses to remember a locale choice across devices. `buildpad init|bootstrap --locales en,id [--default-locale en]` configures locales; `buildpad migrate i18n` moves an existing app onto `app/[lang]`; `upgrade` installs lib-module dependencies a release introduces; `validate` flags a duplicate root layout or a missing i18n module.

  **Every package reads its strings from the shared dictionary** (`ui-form`, `ui-table`, `ui-collections`, `ui-interfaces`, `ui-files`, `ui-users`, `ui-forms`, and the relation hooks in `@buildpad/hooks`): ~1,700 user-facing literals moved into `lib/buildpad/i18n/namespaces/*` with English defaults and a complete Bahasa Indonesia catalog. English output is unchanged; mount `BuildpadI18nProvider` (the CLI's `I18nProvider` does it) to render another locale. Main components gained a `translations` prop for per-instance overrides (VForm, VTable, CollectionList, CollectionForm, FileManager, UsersManager, FormBuilder, Upload, ListM2M/O2M/M2A, …); existing text props (`loadingText`, `noItemsText`, ListM2M `translations`) keep precedence. Dates and numbers shown by these components go through the provider's `formatDate`/`formatNumber` (browser locale and zone without a provider, pinned zone with one) — two visible differences: item counts are digit-grouped for the locale (`1,234 items`), and a cell holding an invalid date renders empty instead of "Invalid Date". The `DateTime` interface loads dayjs locale data on demand and localises its calendar. Storybook has a Locale toolbar (`en`, `id`, `ar` for RTL). `InterfaceErrorBoundary` is now a function-component wrapper around the class (same JSX usage). The ESLint rule `buildpad/no-untranslated-literal` guards the migrated packages. A dictionary slot counts as a plural entry only when every key is a CLDR category, so overriding `interfaces.selectRadio.other` no longer drops that namespace's sibling strings.

- b272d96: List managers persist search, filters, sort, and page in the URL by default.

  `UsersManager`, `RolesManager`, `PoliciesManager`, and `FileManager` now mirror
  their settled list state into the query string (`?search=…&role=…&status=…`,
  `?folder=…`, `?sort=-email&page=2`) via a new `useUrlListParams` hook in
  `@buildpad/hooks` — so a filtered view is shareable, reload-safe, and
  observable by URL-level integrations such as the micro-frontend bridge.
  Writes ride the managers' existing 300 ms search debounce, so there is no
  extra work per keystroke; browser Back/Forward and programmatic rewrites
  (dispatch the exported `URL_STATE_EVENT`) flow back into component state.

  **Next.js App Router apps must register a URL writer.** The hook has no
  framework imports (it must keep rendering in Storybook), so it writes through
  whatever the app registers with `registerUrlStateWriter`. The updated
  `DaaSProviderWrapper` template registers `router.replace`; without it the hook
  falls back to native `history.replaceState`, which the App Router ignores
  (`useSearchParams` never updates) and re-asserts its own URL over (observed on
  Next 16) — the parameters silently vanish. If you have customised
  `DaaSProviderWrapper`, add the registration by hand; in development the hook
  warns once when it detects Next.js and no writer. Consumers on `@/lib/buildpad/hooks`
  get the new exports from the regenerated barrel (`useUrlListParams`,
  `useHydrated`, `readUrlParam`, `readUrlIntParam`, `registerUrlStateWriter`,
  `URL_STATE_EVENT`).

  The managers are client-gated (`useHydrated`) while URL persistence is on:
  seeding state from the URL in `useState` initialisers would otherwise render
  differently on the server and the client, a hydration mismatch on every deep
  link. Until hydration they render the same loading shell they showed before
  their first fetch, so nothing meaningful is lost from server output.

  Two url-synced lists on one page (`urlParamPrefix`) merge additively even
  through an asynchronous router writer: the hook merges into the query it last
  asked to be written, not into a `location.search` that has not caught up yet.

  Defaults stay off the URL entirely; deep-linked `?folder=` ids rebuild their
  breadcrumb via the new `useFolders().fetchFolder`. Opt out per instance with
  `urlParams={false}` (embedded surfaces), or namespace with
  `urlParamPrefix="users-"` when two lists share a page.

### Patch Changes

- Updated dependencies [b799724]
  - @buildpad/utils@2.3.0
  - @buildpad/services@2.3.0
  - @buildpad/types@2.3.0

## 2.2.0

### Minor Changes

- 2b199c9: `useRelationM2O` now recovers the relation from the field's own record before erroring, when `/api/relations` reports no matching relation.

  `/api/relations` only reports a relation when a live Postgres FK constraint exists (or `daas_relations` metadata resolved via one). When that DDL step failed or was never run — a mismatched FK target type, a scope/M2O metadata collision — a field configured as `select-dropdown-m2o` hard-errored with "No M2O relation found for X.Y", even though its target was fully recoverable. One request to `GET /api/fields/{collection}/{field}` now resolves it, in two tiers:

  1. `schema.foreign_key_table` — the physical FK. Authoritative when present, and it carries the related PK column (`foreign_key_column`) with it.
  2. `meta.options.related_collection` — what the admin configured. This is the tier that matters when FK creation is the step that failed: no constraint exists, so there is no `foreign_key_table` to read.

  Both come from the same response, so the second tier costs no extra request and does not depend on the backend folding options into the schema block. `useRelationM2M` already resolves its own broken-relation case from `meta.options` the same way.

  A live relation still wins over both tiers, and the fallback is best-effort: if the field request itself fails, the original "No M2O relation found" error is preserved rather than masked.

### Patch Changes

- @buildpad/services@2.2.0
- @buildpad/types@2.2.0
- @buildpad/utils@2.2.0

## 2.1.0

### Patch Changes

- @buildpad/services@2.1.0
- @buildpad/types@2.1.0
- @buildpad/utils@2.1.0

## 2.0.0

### Patch Changes

- @buildpad/services@2.0.0
- @buildpad/types@2.0.0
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

- 4a53873: useRelationM2AItems: alias the real junction primary key onto `.id` for fetched items, not just locally-created ones (R6.1/R6.2/R6.5).

  `displayItems` already aliased the real junction PK onto `.id` for locally-created items, but fetched items just spread the raw junction row through — so for any junction table whose PK isn't literally a column named `id`, `.id` was `undefined` on every fetched row. `ListM2A`'s React keys, drag-and-drop sortable ids, data-testids, and `JunctionItemForm`'s `junctionPrimaryKey` all read `.id` directly, so this silently broke React reconciliation and drag/drop for any non-`id`-named junction PK while leaving the actual save path unaffected (`removeItem`/`updateItem`/reorder already correctly resolved the real PK via `junctionPrimaryKeyField`, never `.id`).

- 2b8413c: ListM2A: drag reorder now works end-to-end and paginated sets are handled safely.

  - Multi-position drags previously looped moveItemUp/moveItemDown against stale state within one tick, staging only a single-position swap. handleDragEnd now computes the full reordered array once (arrayMove) and stages it with a single reorderItems call.
  - `useRelationM2AItems.displayItems` now orders items by the (possibly locally-staged) sort value. Staged reorders previously changed nothing observable: the list snapped back to fetch order and the emitted replace-mode payload — whose order is what the backend persists — kept the old order.
  - reorderItems/moveItemUp/moveItemDown accept a `pageOffset` so any future cross-page reorder writes global sort values instead of page-local 1..N.
  - Drag is now gated on `totalCount <= limit` (all pages, not the current page's row count) — reordering a paginated M2A emits a payload containing only the loaded page, which replace-mode would persist by deleting the other pages' junction rows. The drag-disabled notice uses the same condition, so paginated lists explain why drag is off instead of silently hiding the handles.

- 12f823c: ListM2M: paginated reorder writes global sort values, staged creates render only on the last page, and the broken batch-edit trigger is disabled.

  - `reorderItems`/`moveItemUp`/`moveItemDown` in useRelationMultipleM2M accept a `pageOffset` (ListM2M passes `(currentPage - 1) * limit`), so reordering on page 2+ no longer collides with every other page's 1..N sorts. The staged updates are emitted in the ChangesItem and persist on save.
  - `displayItems` now orders by the (possibly staged) sort value, so an arrow reorder is visible immediately instead of only after a server round-trip.
  - Locally staged creates previously rendered on every page (the hook appends all of `changes.create` to whatever page is fetched); ListM2M now shows them only on the last page, where totalCount already accounts for them.
  - The batch-edit button opened `CollectionForm(mode='edit', id=undefined)` — an empty broken form with no batch-apply logic behind it. It is now disabled with an explanatory tooltip until a real batch-edit flow exists.

- 2be8218: Fix ListM2M arrow-reorder misalignment with staged creates (N2).

  `moveItemUp`/`moveItemDown` in `useRelationMultipleM2M` recomputed their own "visible" array from the hook's unfiltered `displayItems` (includes every staged create, globally sorted), while `ListM2M` passed an `index` from its own page-local `visibleItems` (staged creates hidden on any page that isn't the last). Whenever a staged create existed, the two arrays disagreed and the arrow reorder moved the wrong item. Both functions now take the caller's exact page-local array instead of an index they re-derive differently — this is a breaking change to their signature (`(pageItems, index, pageOffset?)` instead of `(index, pageOffset?)`).

- 1226ec5: ListM2M: resolve the display-template label immediately when picking or creating an item, not just after save+reload.

  Picking an item via "Add Existing" only ever staged `{ [junctionField]: { id } }` locally, so a display template referencing e.g. `name` had nothing to resolve against and rendered a blank label until the parent form was saved and the list reloaded — most visible when adding a relation on a brand-new, unsaved parent, where no reload ever happens.

  The select modal has already loaded the rows it is showing, so `BulkAction.action` now receives them alongside the selected ids (`(selectedIds, selectedRows?)` — a new optional parameter, so existing bulk actions are unaffected), and the modal's list is asked for whatever fields the display template needs. `ListM2M` passes those rows to `selectItems`, which keeps them in display-only state so the label resolves immediately, with no extra request and no await between the click and the modal closing. "Create New" does the same with the record `CollectionForm` just returned.

  The staged junction payload deliberately stays reference-only (exactly the related primary key): `CollectionForm` distinguishes "link this existing row" from "deep-create a new one" by that object carrying nothing else, so display fields must never be merged into it. A regression test in `@buildpad/hooks` now pins that contract against the same flatten logic the save path uses.

- 944c25c: useRelationM2MItems: resolve the junction table's real primary key on every path, and fix the defects that surfaced once its per-row URLs started working.

  The junction PK is the identity behind every per-row URL this hook builds. For a junction whose PK column isn't literally named `id`, reading `.id` resolved to `undefined` and the request silently targeted `/api/items/{collection}/undefined` — which a string-PK backend answers 2xx, so the UI reported a delete or reorder that never happened.

  **The PK is now resolved once, defensively** (`relationInfo?.junctionPrimaryKeyField?.field ?? 'id'`, matching the sibling hooks) and used everywhere:

  - `loadItems` aliases it onto `.id`, but **guarded**: a row whose PK column is absent from the response is passed through untouched. Writing `undefined` over a real `id` would collapse every row onto one identity and point every URL at `/undefined` — worse than the bug the alias fixes. This is the rule `useRelationMultipleM2M` already documents.
  - `createJunctionItem` returns the created row aliased, and `selectItems` now returns the **server rows** rather than the request bodies it had built — those carried no primary key of any name, so a caller could never remove what it had just added, even when the PK was named `id`.
  - `removeItem` and `updateSortOrder` resolve the PK themselves rather than trusting `.id`, reject a row that has none instead of requesting `/undefined`, and encode it into the path.

  **Other defects fixed in the same paths:**

  - `loadItems` always fetches the related collection's primary key and the sort field, not just the junction PK. Without the related PK, `selectedPrimaryKeys` came back empty whenever the caller's `fields` omitted it, so the "already linked" filter excluded nothing and the user re-linked rows the junction already had.
  - `totalCount` is inferred from page fullness instead of `meta.total_count`, which on this DaaS build is the unfiltered count of the whole junction table — it reported every junction row in the database as this parent's count, producing phantom pages. The sibling hooks, FileManager and Upload all carry the same note.
  - `search` is sent whenever it is supplied. It was gated behind an optional `enableSearchFilter` that defaults to undefined, so a caller passing `search` alone had it discarded with no error.
  - `sortDirection` applies to the configured sort field, not only to a caller-supplied one, and a bare `sortField` is prefixed with the junction field exactly as `fields` entries are — otherwise it asked the backend to sort the junction table by a column that only exists on the related one.
  - `updateSortOrder` takes a `pageOffset` (defaulting to the last load's offset). Numbering rows 1..N per page collided with the previous page's values, so a reorder on page 2 interleaved the two pages on the next sorted load.
  - `selectItems` and `updateSortOrder` use `Promise.allSettled`. These are independent writes, so a rejection partway through still left the earlier rows committed while the UI reported total failure — and the retry duplicated them.
  - `moveItemUp`/`moveItemDown` bound both ends of the index. An index past the end — a row removed, or the page shrunk between render and click — used to fall through, writing `undefined` into the copied array and renumbering the real rows before throwing on it.
  - Mutations refresh the list, so `items`, `totalCount` and `selectedPrimaryKeys` are no longer stale behind a success toast, and newly linked rows are given a sort value instead of a NULL that made them clump.
  - `selectedPrimaryKeys` keeps a related key of `0`, which `.filter(Boolean)` discarded.
  - Overlapping loads are sequenced with a request-generation guard, so an older response can no longer overwrite a newer one.

  **useRelationM2A** now detects the junction table's primary key instead of hardcoding `{ field: 'id' }` at both relation-info construction sites. That hardcode made the junction-PK alias already shipped for M2A a no-op on exactly the junctions it was written for, and the test covering it hand-built the relation info, bypassing the producer.

  The hook's README examples are corrected: they documented `addItem` and `reorderItems`, which it does not return, and called `removeItem(tag.id)` with a bare id where the signature takes a junction row — reading `.id` off a string yields `undefined`, so the one documented path produced the very `/undefined` request this change eliminates, on every junction table.

- 1523349: M2M: alias the junction PK onto `.id`, fix the junction save path, and make ListM2M refetch on a record switch.

  - **Junction updates are no longer silently dropped on save.** `CollectionForm`'s M2M flush read the junction row's PK as a hardcoded `entry.id`, while the hook keys its staged update entries by the junction's real PK column. For any junction table whose PK isn't named `id`, every staged update (reorder, junction-field edit) was skipped and the save still reported success. The junction PK is now resolved from the schema and read by name, and a key mismatch throws instead of skipping.
  - **`useRelationMultipleM2M` aliases the junction PK onto `.id` for fetched items** (previously only locally-created ones got it), so `ListM2M`'s React keys, DnD sortable ids and drag-end matching work for junctions whose PK isn't `id`. The alias is applied after local edits are overlaid (a staged edit can carry its own `id`) and falls back to the row's existing `id` when the PK column is absent from the response, rather than overwriting every row's identity with `undefined`.
  - **Staged changes are discarded when the parent record changes.** Previously they survived, so navigating between records without a remount let record 1's staged links and deletions ride onto record 2 — and saving record 2 also mutated record 1.
  - **`existingItemCount` is inferred from page fullness** instead of `meta.total_count`, which on this backend is the unfiltered collection count. It reported the whole junction table as one parent's count, which disabled drag-and-drop entirely, hid staged creates behind a bogus page count, and rendered phantom pagination.
  - **`ListM2M` refetches when `primaryKey` switches to another record** (the load-signature dedupe omitted it, so the previous record's rows stayed on screen), and clears them when switching to an unsaved parent. `refreshKey` is compared separately from the signature so a record switch that also clears `value` doesn't fire the same query twice. Page, search and selection reset on the switch, and a failed load no longer poisons the dedupe permanently.
  - **Multi-select assigns distinct sort values.** Every id in one batch previously got the same value, losing the chosen order on save.
  - **The select modal's "already linked" exclusion covers every page**, not just the loaded one — it was offering items already linked elsewhere, staging duplicate links.
  - Smaller fixes: a guarded load no longer strands the loading state, and the junction-fields form is hidden for not-yet-saved rows rather than fetching a `$new-` sentinel id.

- 925e201: useRelationM2M/useRelationO2M resolve real primary keys instead of hardcoding "id", and ListO2M keys rows by the resolved PK.

  - `relatedPrimaryKeyField`, `junctionPrimaryKeyField` (M2M) and `relatedPrimaryKeyField`, `parentPrimaryKeyField` (O2M) were hardcoded to `id`/`uuid` (junction: `id`/`integer`). They are now detected from the collection schema (`is_primary_key`), the same way useRelationM2A already does, with the old values as a graceful fallback when the schema can't be read.
  - `useRelationO2MItems` and ListO2M now key every read/write off the resolved PK field. Hardcoded `.id` made removeItem/deleteItem/reorderItems hit `/api/items/{collection}/undefined` (silent no-ops) and corrupted staged-change matching, React keys, and checkbox selection for any related collection whose PK isn't literally `id`.
  - `resolveRelationFields` drops the bootstrap `"id"` default from `fields=` queries when the resolved PK isn't `id` — that placeholder referenced a column that doesn't exist on such collections and 500'd the request. (Overlaps in intent with PR #99's M2M-side fix; reconcile when both land.)
  - Known limit, unchanged here: ListO2M's emitted payload entries still key items by a literal `id` property. That backend-contract check has since been done (see the ListO2M changeset in this same release): the literal `id` is what the relation writer actually reads, because `directus_relations.many_primary` is always `"id"` in practice — so this shape is correct, and supporting a non-`id` PK on the write path needs a backend change rather than a client one.

- Updated dependencies [585362e]
- Updated dependencies [89f532b]
- Updated dependencies [c67c651]
- Updated dependencies [ddbc1bd]
- Updated dependencies [50a4057]
- Updated dependencies [577eda9]
  - @buildpad/utils@1.11.1
  - @buildpad/services@1.11.1
  - @buildpad/types@1.11.1

## 1.10.0

### Minor Changes

- 5981327: Add first-class support for **Module-Level Access** — application capability
  flags that are not tied to a collection — and retire the superseded
  `custom_permissions` approach.

  DaaS has two independent permission dimensions. Record-Level Access
  (`daas_permissions`) covers collection CRUD; Module-Level Access
  (`daas_policies.module_access`, keyed by the `daas_module_access_keys` registry)
  covers named capabilities like `reports:export`. The platform has shipped the
  second dimension, but this repo had no support for it at all — so every
  `hasModuleAccess(...)` call the agent skills instruct agents to write was a
  runtime error.

  **New API**

  - `@buildpad/types` — `ModuleAccessKey`, `ModuleAccessMap`,
    `MODULE_ACCESS_KEY_PATTERN`, `RESERVED_MODULE_ACCESS_NAMESPACES`, and
    `Policy.module_access`.
  - `@buildpad/services` — `PermissionsService.hasModuleAccess()` / `.moduleAccess`
    / `.ensureLoaded()`, plus `ModuleAccessKeysService` for registry CRUD (via the
    generic items API — DaaS exposes no dedicated route) and `buildModuleAccessTree`.
  - `@buildpad/hooks` — `usePermissions()` now returns `moduleAccess` and
    `hasModuleAccess`; new `useModuleAccess(key)`, `useModuleAccessMap()`, and
    `useModuleAccessKeys()`.
  - `@buildpad/ui-users` — `ModuleAccessPanel` (mounted as the "Module-Level
    Access" tab of `PolicyDetail`, beside the renamed "Record-Level Access" tab)
    and `ModuleAccessKeysManager` for the registry.
  - `@buildpad/cli` — `lib/module-access/enforce.ts` server guard
    (`enforceModuleAccess` → `ModuleAccessError(403)`) and the
    `/module-access-keys` page; both registered.
  - `@buildpad/mcp` — new `get_module_access_pattern` tool; `get_rbac_pattern`
    now returns a `moduleAccess` section pointing at it, so agents stop reaching
    for role-name checks on non-CRUD gates.

  **`hasModuleAccess` fails closed.** It returns `false` while loading and on
  error — deliberately unlike `canPerform`, which is optimistic. A capability flag
  gates something the user is presumed _not_ to have, so an unresolved state must
  never render the gated control. Render a skeleton while `loading` if flicker
  matters.

  **Permission caches are now scope-keyed.** DaaS resolves `/permissions/me`
  against the active Resource URI, so `PermissionsService`'s 30s cache keys on the
  `daas_resource_uri` cookie and `usePermissions` refetches when it changes.
  Without this a tenant switch served the previous tenant's permissions.

  **Removed:** `cli/templates/lib/permissions/custom.ts` and
  `cli/templates/components/CustomPermissionsEditor.tsx`. These implemented the
  superseded `custom_permissions` design and were non-functional against current
  DaaS — the column and the `/api/permissions/me/custom` endpoint they depend on
  do not exist. They were never in the registry, so `buildpad add` could not
  install them; no project can have them via tooling. Projects that copied them by
  hand should migrate to Module-Level Access (keys must be lowercased to satisfy
  the platform key format).

### Patch Changes

- Updated dependencies [5981327]
  - @buildpad/types@1.10.0
  - @buildpad/services@1.10.0
  - @buildpad/utils@1.10.0

## 1.9.3

### Patch Changes

- @buildpad/services@1.9.3
- @buildpad/types@1.9.3
- @buildpad/utils@1.9.3

## 1.9.2

### Patch Changes

- @buildpad/services@1.9.2
- @buildpad/types@1.9.2
- @buildpad/utils@1.9.2

## 1.9.1

### Patch Changes

- @buildpad/services@1.9.1
- @buildpad/types@1.9.1
- @buildpad/utils@1.9.1

## 1.9.0

### Patch Changes

- @buildpad/services@1.9.0
- @buildpad/types@1.9.0
- @buildpad/utils@1.9.0

## 1.8.1

### Patch Changes

- @buildpad/services@1.8.1
- @buildpad/types@1.8.1
- @buildpad/utils@1.8.1

## 1.8.0

### Patch Changes

- @buildpad/services@1.8.0
- @buildpad/types@1.8.0
- @buildpad/utils@1.8.0

## 1.7.0

### Minor Changes

- 90dc795: New users-management module: `@buildpad/ui-users` package with the full RBAC
  admin surface — `UsersManager`/`UserDetail` (role assignment, status, static
  token, direct policy attachment), `RolesManager`/`RoleDetail` (hierarchy,
  scope-assignment rules, membership management, policy attachment), and
  `PoliciesManager`/`PolicyDetail` (access flags + per-collection permissions
  matrix via `system-permissions`). Adds `useUsers`/`useRoles`/`usePolicies`/
  `useAccess` hooks and `parseDaaSError` to `@buildpad/hooks`, `User`/`Role`/
  `Policy`/`Access` types to `@buildpad/types`, and the `users-management`
  component + `users-routes` lib module (six page templates) to the registry.
  Ships a Playwright e2e suite (`playwright.users.config.ts`, `test:users:*`
  scripts) with an API-tier module-flow + RBAC-matrix spec and a Storybook-tier
  smoke spec, verified against a live DaaS4 instance.

### Patch Changes

- Updated dependencies [90dc795]
  - @buildpad/types@1.8.0
  - @buildpad/services@1.8.0
  - @buildpad/utils@1.8.0

## 1.6.0

### Patch Changes

- @buildpad/services@1.6.0
- @buildpad/types@1.6.0
- @buildpad/utils@1.6.0

## 1.5.0

### Minor Changes

- 94604c9: Add a packaged Files management module so consumers don't have to hand-build the `/files` Studio experience.

  - New `@buildpad/ui-files` package: `FileManager` (drag-and-drop upload, import-from-URL, folders, grid/list views, search, bulk delete) and `FileDetail` (metadata edit + image/video/audio/PDF preview), shipped as the `file-manager` registry component.
  - New `useFolders` hook and `tags`/`location` support on `useFiles` file metadata.
  - New CLI scaffolds: `files-routes` (the `/files` and `/files/[id]` pages) plus `/api/files/import`, `/api/folders`, and `/api/folders/[id]` proxy routes.

- 94604c9: Bring the Files module to feature parity with the DaaS Studio.

  - **RBAC gating**: `FileManager`/`FileDetail` accept a `filesCollection` prop (default `daas_files`) and gate upload, new folder, delete, and edit via `usePermissions` (admin bypass; optimistic while loading).
  - **List view**: select-all header checkbox and a per-row actions menu (Edit / Download / Delete); file cards show a category badge with an image-error fallback; upload progress bar.
  - **File detail**: two-column layout adding a read-only info panel (`FileInfoPanel` — id+copy, MIME, size, dimensions, duration, storage, timestamps), move-to-folder selector, focal-point X/Y for images, replace-file, open-in-new-tab, and signed-URL download.
  - **Folder rename** UI (reuses the folder dialog).
  - **Data layer**: `useFiles` gains `replaceFile` and `getDownloadUrl`, `updateFile` accepts focal point, and the file view-model carries `storage`/`duration`/`focal_point_*`.
  - New `/api/files/[id]/download` proxy route template.

### Patch Changes

- @buildpad/services@1.5.0
- @buildpad/types@1.5.0
- @buildpad/utils@1.5.0

## 1.4.1

### Patch Changes

- Updated dependencies
  - @buildpad/services@1.4.1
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

- Released in lockstep; no functional changes.

## 1.1.0

### Minor Changes

- **Version realignment to 1.x.** Consumer manifests written before per-package versioning recorded component versions as `1.0.0`, while packages were versioned `0.1.x`–`0.2.0` — so `npx buildpad outdated` could never detect updates (`1.0.0 >= 0.2.0`). All packages now release in lockstep from `1.1.0` so the upgrade mechanism works for every existing install.

### Patch Changes

- `useRelationM2OItem.loadItem`: when the relation targets a non-`id` column, the selected item is loaded via a filter query (`filter[<targetField>][_eq]=<value>&limit=1`) instead of the by-id path route, which failed for values containing `/` or `:` (e.g. a `uri_path`). Relations targeting `id` are unchanged.

## 0.2.0

### Patch Changes

- Established per-package semver baseline. This package now carries its own independent version tracked via Changesets. Future releases will record component-level changes here so `npx buildpad outdated` and `npx buildpad changelog` can surface the relevant diff.

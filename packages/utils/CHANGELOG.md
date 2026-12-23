# @buildpad/utils

## 3.13.0

### Minor Changes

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

- 67b27fc: Forms: per-policy `state_hidden_fields` (policy id -> field keys) removes those fields from the generated read rule (and update rule) of that policy, with a "Hidden fields" picker next to "Editable fields". Seeded and admin policies are still skipped.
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

- 8f75b09: A workflow state can be saved without an SLA: clearing "Due after" clears its reminders. The state permissions picker is labelled "Policies", hides platform/admin policies behind "Show all policies", explains the records scopes and warns when "Own records only" is used without a user_created field. Owner role and scope field get plain descriptions.
- 4f6f1f1: File fields (FB-04): the field-interface mapper now passes `maxSize`/`maxFiles` to the `files` interface (and `maxSize` to `file-image`), so the size limit of `file_limits` is enforced before upload. `file_limits.library` (`all` | `related` | `none`, set in the FormBuilder field settings) controls Add Existing: `related` gives `Files` `libraryScope="related"` (only the user's uploads and files attached to records of the field they can read, no folder browsing), `none` hides Add Existing.
- 218c25e: Form drafts (FB-06): `useFormSubmissionDrafts().load(formKey, { userId })` filters on the given user id; without one it uses `$CURRENT_USER`, and if the backend refuses that in a query filter (400) it reads `/api/users/me` and filters on the id. Other errors are thrown. `DynamicForm` takes `currentUserId`, shows a draft load error on the form instead of swallowing it, shows a small "Draft saved <time>" indicator, and reports a failed delete of the draft after submit.
- a640b46: `useFormDefinitions` keeps `api_groups` and `parent_link` when it reads a definition, so a publish no longer drops them. Generated state-permission read rules also cover the submission stamp (`fb_form_key`, `fb_form_version`) when the target collection has it (`planStatePermissions({ readFields })`), so a non-admin renders the published version the record was filled on.
- f553907: Optimistic locking and history (FB-08). `apiRequest` takes `onResponse`; `ItemsService.readOne`/`updateOne` take `{ onEtag }` and `updateOne` `{ ifMatch }`. `CollectionForm` (and so `DynamicForm`) sends the loaded `ETag` as `If-Match` when the backend gave one; a 409 shows "someone else changed this record" with a reload that keeps the user's edits over the latest row. New `RevisionHistory` component (registry `revision-history`) lists an item's revisions with who/when/action/changed fields.
- 3f4bb15: Timestamp fields (`timestamp with time zone`, no interface) show date and local time instead of a mis-parsed time only; the DateTime interface parses zoned ISO values as instants. The workflow instance assignment card shows the owning scope as a path of scope names (raw URI as tooltip).
- 8462dce: Workflow assignments: the form has a State field picker (the target collection's string fields, `status` by default; "The workflow writes the current state into this field") and sends `state_field` on create and update; the list shows a State field column ("Not set" when empty). `createAssignment` / `updateAssignment` return the answer's `meta.warnings` as `warnings`, and the form shows them after a save. Form builder: "Start from scratch" creates the `fb_` collection with the submission stamp columns `fb_form_key` and `fb_form_version` (`formStampFieldSpecs()`), and saving a form bound to an existing collection adds whichever of them it lacks (`missingFormStampFieldSpecs`). Both columns are left out of the palette.
- 1010c29: `WorkflowInbox` opt-in extras (WF-07, WF-08): `fields` / `fieldLabels` add record columns (the Engine's `item`); `showFilters` adds state / workflow / collection filters, and `state` / `workflowId` / `collection` fix them; `enableBulkReassign` adds row selection and a Reassign dialog that assigns the selected rows one by one, or every live instance matching the filters through the Engine's bulk reassign (`POST /api/workflow-instances/reassign`), with a user picker for the new assignee. Without the props the inbox is unchanged.
- Updated dependencies [4bf0e5b]
- Updated dependencies [d533605]
- Updated dependencies [ce7e5dd]
- Updated dependencies [4fa068e]
- Updated dependencies [0f2de67]
- Updated dependencies [4f6f1f1]
- Updated dependencies [67b27fc]
- Updated dependencies [bced3c8]
- Updated dependencies [abdf220]
- Updated dependencies [8462dce]
- Updated dependencies [30d34eb]
  - @buildpad/types@3.13.0

## 3.12.0

### Patch Changes

- @buildpad/types@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/types@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/types@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/types@3.9.0

## 3.8.0

### Patch Changes

- 2621772: New `@buildpad/ui-notifications` package (registry component `notifications`): one notification bell and inbox for every Buildpad app, with an unread badge, a filtered inbox and a detail pane to reply and act, behind a small adapter. `@buildpad/utils` gains the notifications i18n strings, `@buildpad/ui-comments`' comment mail service can also create in-app notifications (off by default), and the CLI maps `@buildpad/ui-notifications` imports to `components/ui/notifications`.
  - @buildpad/types@3.8.0

## 3.7.0

### Minor Changes

- d67b55a: New Comments module (`@buildpad/ui-comments`, CLI target `comments`; recipe at /comments): comments for any record. `CommentsKit` shows threads with replies at any depth (the indent shrinks per level), a comment box with bold, italic, underline, bullets and an emoji picker (Ctrl/Cmd+Enter sends, Esc cancels, Enter continues a list), @mentions, and one-click emoji reactions from a fixed list of twelve, with counts, names in the tooltip and optimistic updates that roll back on a failure. Posting, replying and reacting never blank the list: it stays on screen and is replaced quietly. Comment text is rendered as React nodes only, so a comment cannot inject markup. Keyboard and screen readers: the emoji and reaction pickers take focus when opened from the keyboard and give it back on Esc; focus returns to the control that opened the editor, a reply box or the delete confirmation when it closes; loading, uploads, refused pictures, copied links and the picture viewer's paging are announced; and the title is a heading (`headingLevel`, default 2) that names the section.

  The kit talks to its data through a `CommentsAdapter`. `itemsAdapter` is the default: it reads a whole thread in two requests (the top-level comments, then every reply by `root`, with the reactions nested), writes through the app's `/api/items/...` routes under the signed-in user's own permissions, and uses the column names of the `add-comments` skill (`parent`, `root`, `author`, `body`, `photos`, `created_at`; reactions with `emoji`, `reacted_by`, `target_comment`), all overridable. The skill's create hook stamps the author, the thread root and the access. Comments are immutable unless the adapter offers `edit`, `remove` or `resolve`; without `react` the chips are read-only; a viewer who may not comment sees the list and the chips only.

  Strings come from the new `comments` namespace of the shared dictionary (English and Bahasa Indonesia); overrides via `BuildpadI18nProvider` or the component's `translations` prop. The CLI gains a `collaboration` category. @mentions: typing `@` searches people after a short pause (`/api/users`, or your own function), arrow keys and Enter or Tab choose, Esc closes the list; a mention is stored in the text as `@[Name](user:<uuid>)` (the add-comments skill's format), shown as a chip, and your own stands out. At most ten people per comment. The create hook decides who may be mentioned. Pictures: a picture button and paste from the clipboard (a screenshot works), PNG, JPEG, GIF or WebP up to 10 MB and at most 20 per comment (SVG is refused), uploaded to `POST /api/files` and stored as file ids in `photos`, shown as thumbnails that open a viewer with previous, next and arrow keys; a picture alone is a valid comment, and Send waits while one is uploading. `itemsAdapter({ images: true })` turns it on. Notification emails ship as DaaS code in the package's `schema/` folder, not as browser code: a custom service (`comment_mail`) and two create hooks that email the people mentioned in a new comment and the author of the comment that was answered (never the author themself, never twice for one comment, skipping inactive people and addresses that cannot receive mail, every value HTML-escaped, never affecting the comment, sending nothing until `CONFIG` says who may be emailed, and keeping the commenter's address out of Reply-To unless `replyToAuthor` is set). They are pasted into a DaaS (`schema/README.md` has the steps) and were tested in a sandbox built like the DaaS's, not against a real DaaS or mail server. Not in this version: an unread marker, a Mentioned page, and a log of sent emails.

### Patch Changes

- @buildpad/types@3.7.0

## 3.6.0

### Minor Changes

- 4b2e73f: New AI Chat module (`@buildpad/ui-chat`, CLI targets `ai-chat`, `ai-chat-routes` and `ai-chat-proxy-routes`; recipe at /ai-chat): an assistant backed by a Chocolate Factory agent, as a docked side panel (`AiChatPanel`, which docks beside the page from 75em through `--bp-ai-chat-offset`) or a floating widget (`AiChatWidget`), opened by `AiChatButton` and ⌘I / Ctrl+I through `AiChatProvider`; `AiChat` is the chat itself for other shells. Streaming Markdown answers, one working word while the agent searches, Stop, Try again, Copy answer, starter questions, recent chats, image attachments (paper clip, paste, drag and drop) and annotated screenshots of the page (the get-feedback region selector, snapdom capture and annotator). Ported from the Buildpad Platform's Ask AI panel.

  Two backends: `chocolateFactoryBackend` calls the agent from the browser (streams on Amplify Hosting; stateless mode with transcripts kept in local storage, because Chocolate Factory's CORS headers don't expose `X-Conversation-Id`; the key is visible to the browser), with its settings from `GET /api/ai-chat/config` (`ai-chat-routes`) via `useChocolateFactoryConfig`; `routeBackend` posts to the app's own `POST /api/ai-chat` and `GET /api/ai-chat/history` (`ai-chat-proxy-routes`), which keep the key on the server and the conversation in Chocolate Factory behind HMAC-signed tokens (`AI_CHAT_SECRET`), and stream only on a long-lived Node server.

  Strings come from the new `chat` namespace of the shared dictionary (English and Bahasa Indonesia); overrides via `BuildpadI18nProvider` or the components' `translations` prop. The CLI pins `ai` ^5.0.282 (the first to accept the `finishReason` Chocolate Factory sends on its stream's finish chunk), `@ai-sdk/react` ^2.0.285, `react-markdown`, `remark-gfm`, `use-stick-to-bottom` and `@zumer/snapdom`.

### Patch Changes

- @buildpad/types@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/types@3.5.2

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

## 3.5.0

### Patch Changes

- @buildpad/types@3.5.0

## 3.4.1

### Patch Changes

- @buildpad/types@3.4.1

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

- 0a2ed8a: Users and Files modules: the fixes that were made in `@buildpad/ui-cron` and `@buildpad/ui-workflows` first.

  **A second click on Create or Save no longer makes a second record** (`UserDetail`, `RoleDetail`, `PolicyDetail`)

  - After a successful create the component goes on as the editor of the record it created: the title is Edit User / Edit Role / Edit Policy, Delete, the tabs of a stored record and the info panel are drawn (for a policy, the permissions matrix), `UserDetail`'s and `PolicyDetail`'s button reads Save and waits for an edit, and a further Save is an update of that record. The components kept `id="new"` and an enabled Create / Save, so a host that did not navigate in `onSaved` (or was slow to) created a duplicate role or policy on the next click. (For a user the second create was refused by the form, which wanted the password again, and with the password typed again by the backend, which has one user per email.)
  - `RoleDetail`: after a create with **Save & Add New** the form is emptied for the next role instead of staying filled with the role just created; a second pick of a Save action while the first is in flight is ignored.
  - `onSaved` is called as before: with the stored record (and for a role the chosen action) after a create and after an update. A host no longer has to navigate after a create to stay correct; navigate so the URL names the record (a reload of `/…/new` opens an empty form). A host that compares its own `id` with `'new'` inside `onSaved` sees `'new'` for every save until it navigates. The generated pages are unchanged.
  - What is typed while a save is in flight is kept as an unsaved edit. `UserDetail` wrote the values it had sent back into the form, and `RoleDetail`'s Save & Stay reloaded the role over them.
  - A save (or a create) answered after the host gave the component another `id` is no longer drawn over that record, and neither is a slow load of the record opened before. `onSaved` is still called with the record that was saved. A policy's unsaved matrix edits are dropped when another policy is opened in the same component; they were applied to that policy on its next Save.
  - An `id` that changes to `'new'` in place opens an empty form; it kept the values of the record shown before.
  - A change of language (or of a `translations` override) no longer loads the record again; the reload reset a form with unsaved edits.

  **No write control, and no open form, until the permissions are known** (`UsersManager`, `RolesManager`, `PoliciesManager`, `ModuleAccessKeysManager`, `UserDetail`, `RoleDetail`, `PolicyDetail`)

  - The gates were optimistic while the permissions request ran: for its length a reader was shown Add User / Add Role / Add Policy / Add Folder / Add Key, full row menus, the selection column with its bulk actions, rows that open the editor, Save, Delete and an open form, and `/…/new` showed Create. These controls are now drawn when the permissions are known. Meanwhile the three forms are covered by their loading overlay and take no edit (the fields are disabled, and so are the permissions matrix and the module-level grants of a policy).
  - Reading does not wait: the lists and the records load at once, and are not loaded again when the permissions arrive.
  - A later refresh of the permissions (a renewed token, another scope) keeps the controls, the selection and the open form as they were until its answer is in.
  - For a browser test: wait for the control (`users-manager-add-btn`, a row menu, `user-detail-save-btn`, …) instead of clicking as soon as the list or the form is drawn; a row click that opens a record works once the permissions are known. The forms have a wrapper with `data-testid` `user-detail-form` / `role-detail-form` / `policy-detail-form`, disabled until then.
  - `RoleUsersManager`, `RolePoliciesManager`, `UserPoliciesManager`, `PolicyAttachmentManager` and `ModuleAccessPanel` have no permission gate and are unchanged.

  **Files: no write control until the permissions are known** (`FileManager`, `FileDetail`)

  - The same optimistic gates: for the length of the permissions request a reader was shown the upload zone (and could drop a file on it), New Folder, the folder menus, Edit / Delete in the list's row menu, the bulk bar, and on the detail page Delete, Replace file and an enabled metadata form. They are now drawn (and the form enabled) when the permissions are known. `FilesToolbar`, `BulkActionsBar`, `FilesGrid`, `FilesList`, `NewFolderDialog` and `FileMetadataForm` take their gates from these two and need no change.
  - Reading does not wait: the library, the file, its preview and its downloads load at once, and are not loaded again when the permissions arrive. A file still opens on a click, and a selection made meanwhile gets its bulk bar when the answer is in.
  - A later refresh of the permissions keeps the controls, an upload in flight and a half-typed metadata form as they were.
  - The empty library says "No files here yet." alone until the permissions are known; the hint after it ("Drag files above…" or "No files are available.") follows.
  - For a browser test: wait for `upload-dropzone`, `files-new-folder`, `file-detail-delete` or `file-detail-replace` instead of acting as soon as the library or the file is drawn.

  **Files: Enter in the New Folder dialog no longer makes a second folder** (`NewFolderDialog`, `FileManager`)

  - The dialog's button is disabled while the folder is being created or renamed, but Enter in its field was not: pressed again (or held) while the request was out, it sent the same name once more, and the backend stored a second folder with that name. Enter now waits like the button.
  - Upload, import from URL, Replace file, the metadata Save and the delete confirmations could not be sent twice by a second click and are unchanged. A second DROP on the upload zone while an upload is in flight still starts a second upload; that is `Upload` in `@buildpad/ui-interfaces`, and is left as it is.

  **A search, filter, sort or page-size change on a later page is one request** (`UsersManager`, `RolesManager`, `PoliciesManager`)

  - On page 2 or later, typing a search, clearing one, picking a role or status filter, sorting a column or picking another page size sent two requests: the new filter for the old page, then the same filter for page 1. The answers could arrive in either order (the lists draw whichever comes last), and a backend that refuses a page past the end of the list answered the first with an error. The list now sends the one request for page 1. A page restored from the URL is kept as before.
  - `ModuleAccessKeysManager` (one request for the whole tree, searched in the browser), `RoleUsersManager` and the policy picker do not page and are unchanged.

  **Files: a search or a folder opened from a later page is one request, for page 1** (`FileManager`)

  - With `urlParams={false}`, typing a search (or clearing one), opening a folder or going back up from page 2 or later sent two listings: the new search or folder for the old page, then for page 1.
  - With the URL in step (the default) it was worse: the old page was written back over the reset, so the list asked for the OLD page of the new search or folder and stayed there (stepping back one request at a time when that page was empty). The list now sends the one request for page 1, and the URL drops its `page`. A folder and a page restored from the URL are kept as before.

  **The footer names one row in the singular** (`@buildpad/utils` `users` namespace, `ListFooter`, the three lists)

  - A list of one read "Showing 1 of 1 users" / "roles" / "policies". `usersManager.itemsLabel`, `rolesManager.itemsLabel` and `policiesManager.itemsLabel` are now plural forms (`{ one: 'user', other: 'users' }`), as the namespace's `count` entries are, and the footer picks the form the locale's plural rules give the TOTAL: "Showing 1 of 1 user", "Showing 1 of 26 users". Indonesian nouns have one form: `{ other: 'pengguna' }`.
  - An override of one of these three keys (a `translations` prop, a provider dictionary) is now typed as plural forms. A dictionary that still holds one string there keeps working: the footer shows the string as it is.
  - `ListFooter`'s `itemsLabel` prop takes plural forms or, as before, one string.

### Patch Changes

- @buildpad/types@3.3.0

## 3.2.0

### Minor Changes

- 1fc676e: Workflows module: four fixes that were made in `@buildpad/ui-cron` first.

  **A second click on Create no longer makes a second record** (`WorkflowDetail`, `WorkflowAssignmentDetail`)

  - After a successful create the component goes on as the editor of the record it created: the title and the breadcrumb are the record's, the button reads Save Changes and waits for an edit, and a further Save is an update of that record. It kept `id="new"` and an enabled Create button, so a host that did not navigate in `onSaved` (or was slow to) created a duplicate on the next click.
  - `onSaved` is called as before: with the stored record after a create and after an update. A host no longer has to navigate after a create to stay correct; navigate so the URL names the record (a reload of `/…/new` opens an empty form). A host that compares its own `id` with `'new'` inside `onSaved` sees `'new'` for every save until it navigates.
  - A user who may create but not update gets the record it created read-only.
  - `WorkflowAssignmentDetail` keeps a collection typed while the save was in flight; the answer replaced it with the collection that was sent.
  - A save (or a create) answered after the host gave the component another `id` is no longer drawn over that record. `onSaved` is still called with the record that was saved.

  **No write control, and no open form, until the permissions are known** (`WorkflowsManager`, `WorkflowAssignmentsManager`, `WorkflowDetail`, `WorkflowAssignmentDetail`)

  - The gates were optimistic while the permissions request ran: for its length a reader was shown Add Workflow / New Assignment, full row menus, Save, an editable form and an editable diagram, and `/…/new` opened its form before turning into access-denied. These controls are now drawn when the permissions are known. Meanwhile the editors are covered by their loading overlay and take no edit, the diagram has no edit control (so neither dialog can open), and a new record's form is neither opened nor refused.
  - Reading does not wait: the lists and the records load at once, and are not loaded again when the permissions arrive.
  - A later refresh of the permissions (a renewed token, another scope) keeps the controls and the open form as they were until its answer is in.
  - The Cancel / Back button keeps its wording: it reads Back only for `readOnly` or once the permissions say the user may not save.
  - `WorkflowInstancesManager` and `WorkflowInstanceDetail` have no permission gate and are unchanged.

  **A search or a page-size change on a later page is one request** (`WorkflowsManager`, `WorkflowAssignmentsManager`, `WorkflowInstancesManager`)

  - On page 2 or later, typing a search, clearing one or picking another page size sent two requests: the new filter for the old page, then the same filter for page 1. The first answer was dropped, so nothing showed on screen, but a backend that refuses a page past the end of the list answered it with an error. The list now sends the one request for page 1. A page restored from the URL is kept as before.

  **The footer names one row in the singular** (`@buildpad/utils` `workflows` namespace, the three lists)

  - A list of one read "Showing 1 of 1 workflows" / "assignments" / "instances". `workflowsManager.itemsLabel`, `assignmentsManager.itemsLabel` and `instancesManager.itemsLabel` are now plural forms (`{ one: 'workflow', other: 'workflows' }`), as the namespace's `count` entries are, and the footer picks the form the locale's plural rules give the TOTAL: "Showing 1 of 1 workflow", "Showing 1 of 26 workflows". Indonesian nouns have one form: `{ other: 'alur kerja' }`.
  - An override of one of these three keys (a `translations` prop, a provider dictionary) is now typed as plural forms. A dictionary that still holds one string there keeps working: the footer shows the string as it is.

### Patch Changes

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

## 3.0.0

### Major Changes

- 9544e24: Add the interface manifest, `lib/buildpad/interface-manifest.ts`: one data table of field-interface identity, with an entry per interface id (aliases, registry component, component export name, compatible field types, group, behaviour flags, form-builder picker descriptor, loading class). The interface tables that were kept by hand are derived from it, under their old names and with their old values. How stored records render does not change.

  - `getFieldInterface` resolves the legacy alias ids (`textarea`, `wysiwyg`, the xtremax workflow ids, …) through `normalizeInterfaceId()`; they are no longer extra `case` labels. The switch first sees the id with only the registry aliases resolved (as in 2.6), so a `case` a project added for a legacy id or its own variant is still reached; only an id no case names falls back to its manifest renderer id. `REGISTRY_INTERFACE_ALIASES`, the concealing set, `CHOICE_INTERFACES`, `PROVISIONABLE_INTERFACES` and `isPresentationField` are derived from the manifest.
  - The utils barrel exports the manifest and its helpers (`INTERFACE_MANIFEST`, `normalizeInterfaceId`, `getInterfaceManifestEntry`, `interfaceHasFlag`, `isPresentationInterface`, `isNonFlatRelationalInterface`, `isSelfPersistingInterface`, `isRelationListInterface`, …), and the field-level `isNonFlatRelationalField(field)` (an m2a/m2m/o2m special or a list-o2m/m2m/m2a interface).
  - `InterfaceGroup` gains `'system'`, the registry group of `system-permissions` (a `Record<InterfaceGroup, …>` needs a `system` key). The `InterfaceType` literals the mapper never returns (`textarea`, `number`, `uuid`, `list-m2o`) are marked `@deprecated` and kept.
  - `interface-registry`, `define-interface` and `load-interfaces` are deprecated: nothing populates that registry and VForm never reads it. They stay exported. With the new `'system'` group, `InterfaceRegistry.getGrouped(true)` returns 8 groups (it used to drop `system` interfaces) and `getInterfacesForApi` names that group "System".

  Upgrade with the 3.0 CLI, which upgrades an entry's dependencies with it; see docs/MIGRATION-3.0.md.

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

- 3fd3c13: New Workflows module: the `@buildpad/ui-workflows` package, the `workflow-management` registry component and the `workflows-routes` lib module. `buildpad add workflows-routes` installs the whole feature.

  - **Definitions** (`WorkflowsManager`, `WorkflowDetail`): the list with search, paging and permission-gated create, edit and delete; the editor with the name, the description and the state machine drawn as a diagram. States and commands are edited in dialogs (`WorkflowStateModal`, `WorkflowCommandModal`: target state, policies, module access keys kept as stored, actions with JSON parameters) or on the canvas (drag a state, draw a connection, move an edge, delete with the menu or the keyboard). `WorkflowDiagram` is exported on its own for a read-only diagram on another page.
  - **Assignments** (`WorkflowAssignmentsManager`, `WorkflowAssignmentDetail`): which workflow the items of which collection get, with an optional filter rule edited as JSON.
  - **Instances** (`WorkflowInstancesManager`, `WorkflowInstanceDetail`): read-only list and detail with the current state, the diagram and the whole transition history.
  - A command is also added from a state's menu (Add Command), so the editor can be worked with the keyboard: a connection can only be drawn with a pointer. An action's Parameters must be a JSON object; the Go engine refuses a definition that stores anything else there.
  - A definition answered without `workflow_json` (the caller's read grant withholds the field) shows a notice in place of the diagram. It is not drawn as an empty machine and the document is never sent, so a save cannot replace the stored one.
  - Navigation is by callback props (`onWorkflowClick`, `onCreateWorkflow`, `onAssignmentClick`, `onCreateAssignment`, `onInstanceClick`, `onBack`, `onSaved`). A detail component keeps `id="new"` after a create, so the page must navigate in `onSaved`; the installed pages do.
  - Permissions are checked on the collections the API enforces: `daas_wf_definition`, `daas_wf_assignment`, `daas_wf_instance` and `daas_wf_history`. Not-found, access-denied and load-error states are drawn as such, never as an empty list.
  - Both backends are supported through the `useWorkflowDefinitions`, `useWorkflowAssignments` and `useWorkflowInstances` hooks.
  - Strings come from the `workflows` namespace (English and Indonesian); every component takes a `translations` override.

  **New npm dependency: `@xyflow/react`** (React Flow 12, MIT) draws the diagram. `add` and `upgrade` install it pinned to `^12.9.3`, and `fix` knows it. `WorkflowDiagram` imports `@xyflow/react/dist/style.css` itself. React Flow shows an attribution on the canvas; `hideAttribution` removes it, which its authors ask organisations to pair with supporting the project.

  **Registry and CLI**

  - `workflow-management` (category `workflow`, not part of `add --all`): 22 files under `components/ui/workflow-management/`; depends on the `types`, `hooks`, `services` and `utils` lib modules and on the `vtable` component.
  - `workflows-routes`: six pages under `app/[lang]/(authenticated)/` (`/workflows`, `/workflows/[id]`, `/workflow-assignments`, `/workflow-assignments/[id]`, `/workflow-instances`, `/workflow-instances/[id]`) and three sidebar entries in a new Automation section. The app dictionary gains `app.nav.workflows`, `app.nav.workflowAssignments`, `app.nav.workflowInstances` and `app.nav.automation`; an existing app gets them from `buildpad upgrade i18n`, and the sidebar shows the English labels until then.
  - `@buildpad/ui-workflows` imports are rewritten to `@/components/ui/workflow-management` (subpaths kebab-cased).
  - `buildpad add` installs a component's missing npm dependencies before it validates the project. It validated first, and validation exits on a type error, so adding a component whose npm package the app did not have yet (here `@xyflow/react`) ended with `TS2307: Cannot find module` and exit code 1, without installing the package or printing the install command. Modules whose dependencies `bootstrap` already installs were not affected.
  - `@buildpad/mcp` embeds the same registry, so `list_components`, `list_lib_modules` and `copy_component` serve both entries.

  **Utils additions the editor uses** (`@buildpad/utils`): the diagram gestures as functions from one document to the next (`removeWorkflowState`, `removeWorkflowCommand`, `moveWorkflowState`, `reconnectWorkflowCommand`), `findWorkflowConnectionProblem` (no command out of an end state, back to its own state, or to something that is no state), the end-state check of `findWorkflowStateProblem` (an end state cannot be given to a state that has commands), and `splitRichText` for strings that carry `<tag>…</tag>` markers.

  Storybook: `pnpm storybook:workflows` (port 6013), built with the others by `pnpm build:storybook`. Docs: the Workflows Module Recipe page.

- 42ab7ff: Data layer for a Workflows admin module: types, data hooks, editor logic and translations. No components yet.

  - **Types** (`@buildpad/types`, `workflow.ts`): `WorkflowDefinitionRecord`, `WorkflowAssignmentRecord`, `WorkflowInstanceRecord`, `WorkflowHistoryRecord`, the `workflow_json` document (`WorkflowJson`, `WorkflowJsonState`, `WorkflowJsonCommand` with `module_access_keys`, `sourceHandle` and `targetHandle`, `WorkflowJsonAction`), the create and update bodies, and `WorkflowListResult<T>`. The four collection names are constants (`WORKFLOW_COLLECTIONS`: `daas_wf_definition`, `daas_wf_assignment`, `daas_wf_instance`, `daas_wf_history`); gate on these, they are the names the API enforces. The older, narrower `WorkflowAssignment`, `WorkflowState` and `WorkflowInstance` types of `@buildpad/hooks`, and the workflow button's own types, are unchanged.
  - **Hooks** (`@buildpad/hooks`): `useWorkflowDefinitions` (list, load every page for a picker, get, create, update, delete), `useWorkflowAssignments` (list, get, create, update, delete) and `useWorkflowInstances` (list, get, full transition history). They work against both backends: list counts are read from `count`/`totalCount`/`totalPages` and from `meta.filter_count`/`meta.total_pages`, `data: null` is an empty page, and `page` and `limit` are always sent.
  - `WorkflowDefinitionRecord.workflow_json` is optional: both backends drop a field the caller's grant withholds, and the hooks do not put an empty machine in its place. `updateDefinition` sends a cleared description as an empty string, which both backends store (the Go engine ignores a `null` there).
  - **Typed errors** (`@buildpad/hooks`): every method of these hooks rejects with a `DaaSRequestError` whose `kind` is `notFound`, `forbidden`, `mfaRequired`, `unauthenticated`, `invalid` or `failure`, with the status, the backend's error code, and the readable message from `parseDaaSError`. A failed load is never an empty list, and a get never resolves without a record. `toDaaSRequestError`, `readDaaSListResponse`, `buildDaaSListQuery`, `readDaaSRecord` and `useDaaSRequest` are exported for other data hooks.
  - **Editor logic** (`@buildpad/utils`): `buildWorkflowCommand` and `buildWorkflowState` build what a dialog saves on top of the stored object, so keys the form has no field for (a command's `module_access_keys`) and the stored key order survive; `findWorkflowCommandProblem`, `findWorkflowStateProblem` and `findWorkflowDefinitionProblem` return what refuses a save, with a code to translate; `applyWorkflowStateSave` and `applyWorkflowCommandSave` apply a dialog's result to the document; `normalizeWorkflowJson` gives every command its `actions` and `policies` arrays; `isWorkflowFilterRule` and `parseWorkflowFilterRule` accept only an object of conditions (or none) as an assignment's filter rule. `clampPage` and `pageAfterRemoval` keep a paged list off a page that no longer exists after a delete.
  - **Translations** (`@buildpad/utils`): a `workflows` namespace with English defaults and the Indonesian catalog.

  `buildpad add hooks`, `add types` and `add utils` (and `upgrade`) install the new files.

### Patch Changes

- Updated dependencies [42ab7ff]
  - @buildpad/types@3.0.0

## 2.6.0

### Minor Changes

- aa26d2b: Resolve the registry's interface ids to the interfaces they name.

  `registry.json` and the DaaS `/api/interfaces` catalog name three interfaces differently from the ids the renderer resolves: `input-tags`, `input-map` and `input-map-gl`. A field saved with one of those fell through to the type-based fallback, so a `json` column configured as tags rendered as a JSON code editor, a map column did the same, and the interface's own options — presets, `allowCustom` and the rest — were dropped without a word.

  All three resolve now, through one exported table that `tests/interface-catalog.test.ts` reads as well. That test used to keep its own copy of the same list, which is how the renderer came to have no entry for `input-tags` at all.

  `Tags` also guards its initial value. A field whose array/string cast is not wired up, such as a `csv` column mid-migration, hands the interface a raw string, and `value.map` threw and took the surrounding form down with it. A non-array value now renders an empty tag list.

### Patch Changes

- @buildpad/types@2.6.0

## 2.5.0

### Patch Changes

- @buildpad/types@2.5.0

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
  - @buildpad/types@2.4.0

## 2.3.0

### Minor Changes

- b799724: Internationalization, phase 2.

  **Component i18n core** (`@buildpad/utils` → `lib/buildpad/i18n/*`, `@buildpad/services`, `@buildpad/hooks`): one `BuildpadTranslations` dictionary shape with English defaults and a bundled `id` catalog, `mergeTranslations` / `interpolate` / `formatCount` (Intl.PluralRules) helpers, and `BuildpadI18nProvider` + `useBuildpadI18n()` / `useBuildpadTranslations()` for locale, direction, pinned-time-zone `formatDate`, `formatNumber` and dictionary lookup. Without a provider every component keeps its English defaults and browser formatting, so existing consumers are untouched. Precedence is component prop > provider dictionary > defaults. `ListM2M`'s `translations` module now re-exports the shared `interfaces.listM2M` namespace (same API).

  **CLI shell — every scaffolded app is locale-ready** (`@buildpad/cli`): a new `i18n` lib module (`lib/i18n/*`: locale config, Accept-Language negotiation, server-loaded dictionaries, an app `I18nProvider` that also mounts `BuildpadI18nProvider`, `useLocaleRouter()` / `useSwitchLocale()`, content-translation query helpers, `components/LanguageSwitcher.tsx`). The root layout moves to `app/[lang]/layout.tsx` (`generateStaticParams`, `notFound()` for unknown locales, `<html lang dir>`, `DirectionProvider`); every page/layout entry of `api-routes`, `content-routes`, `files-routes`, `users-routes`, `forms-routes` and `scope-routes` is retargeted under `app/[lang]/`; `middleware.ts` redirects unprefixed requests to the negotiated locale before refreshing the session; `lib/supabase/middleware.ts` gates routes with the prefix stripped; the login page, app shell (`localeHref`, `stripLocale`, dictionary `labelKey`s, a built-in `LanguageSwitcher` and a `headerActions` slot) and all route pages use the dictionary and the locale-aware router. `app/api/auth/user` gains a field-restricted `PATCH` (language, theme, first_name, last_name, avatar) proxying DaaS `/users/me`, which is what the `LanguageSwitcher` uses to remember a locale choice across devices. `buildpad init|bootstrap --locales en,id [--default-locale en]` configures locales; `buildpad migrate i18n` moves an existing app onto `app/[lang]`; `upgrade` installs lib-module dependencies a release introduces; `validate` flags a duplicate root layout or a missing i18n module.

  **Every package reads its strings from the shared dictionary** (`ui-form`, `ui-table`, `ui-collections`, `ui-interfaces`, `ui-files`, `ui-users`, `ui-forms`, and the relation hooks in `@buildpad/hooks`): ~1,700 user-facing literals moved into `lib/buildpad/i18n/namespaces/*` with English defaults and a complete Bahasa Indonesia catalog. English output is unchanged; mount `BuildpadI18nProvider` (the CLI's `I18nProvider` does it) to render another locale. Main components gained a `translations` prop for per-instance overrides (VForm, VTable, CollectionList, CollectionForm, FileManager, UsersManager, FormBuilder, Upload, ListM2M/O2M/M2A, …); existing text props (`loadingText`, `noItemsText`, ListM2M `translations`) keep precedence. Dates and numbers shown by these components go through the provider's `formatDate`/`formatNumber` (browser locale and zone without a provider, pinned zone with one) — two visible differences: item counts are digit-grouped for the locale (`1,234 items`), and a cell holding an invalid date renders empty instead of "Invalid Date". The `DateTime` interface loads dayjs locale data on demand and localises its calendar. Storybook has a Locale toolbar (`en`, `id`, `ar` for RTL). `InterfaceErrorBoundary` is now a function-component wrapper around the class (same JSX usage). The ESLint rule `buildpad/no-untranslated-literal` guards the migrated packages. A dictionary slot counts as a plural entry only when every key is a CLDR category, so overriding `interfaces.selectRadio.other` no longer drops that namespace's sibling strings.

### Patch Changes

- @buildpad/types@2.3.0

## 2.2.0

### Patch Changes

- @buildpad/types@2.2.0

## 2.1.0

### Patch Changes

- @buildpad/types@2.1.0

## 2.0.0

### Patch Changes

- @buildpad/types@2.0.0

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

- 89f532b: CLI: deliver `conceal.ts`, close the stranded utils exports, and make the registry hash platform-independent.

  `utils/src/conceal.ts` was never registered as a `utils` lib file, so `buildpad add/upgrade utils` had no way to deliver it. Five registry-delivered files already imported it — `InputHash`, `SystemToken`, `FormFieldInterface`, `CollectionForm` and `FormField` — and failed to build in consumer projects. It is now registered as `lib/buildpad/conceal.ts` and re-exported from the utils barrel.

  The barrel had also drifted across three separate commits, not one. Alongside conceal's members it now re-exports `getDefaultValuesFromFields`, `resolveChoiceLabel`, `parseChoiceValues`, `splitCsvValue`, `InterfaceChoice`, `MISSING_FIELD_MARKER`, the auto-generation helpers, and the `interface-types` / `interface-registry` / `define-interface` modules — all of which ship to consumers but had no reachable export path.

  Also fixed, because the drift was undetectable rather than unlucky:

  - `computeFileSha256` now hashes line-ending-normalised content, and a `.gitattributes` pins `eol=lf`. Hashing raw bytes made the registry platform-dependent: generated on a CRLF checkout, its hashes could never match an LF checkout, so `pnpm registry:check` failed permanently and its output was pure noise. `registry:check` now passes.
  - CI runs build, typecheck and unit tests _before_ the registry check. Fail-fast meant the red check aborted the job before any of them ran.
  - `collectUndeclaredImports` now scans `registry.lib`, resolving relative imports in target space. It previously covered components only, which is why a barrel could re-export a module that was not a registry file at all.
  - `@buildpad/cli` is now a known package folder, so `cli/templates/*` files are no longer exempt from the version guard.
  - `build-registry.mjs` only self-executes when invoked directly. The previous guard was always true, so importing it — as the test suite does — rewrote the checked-in `registry.json`.
  - `buildpad upgrade <lib>` no longer reports "up to date" when a registered file is missing on disk. A module that gains a file could not be delivered by version comparison alone, because the version cannot move until a release.
  - `buildpad add` no longer rewrites existing lib files when a module gains one. Adding a file made the "already installed" check fail, and every consumer's customised copies were silently overwritten.
  - The CLI now verifies fetched sources against the registry's `sourceSha256` and warns on mismatch. The field was written but never read.
  - `useModuleAccessKeys` and `module-access-keys` are registered and exported, and the types barrel re-exports `module-access`. `buildpad add users-management` previously produced a project that could not build.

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

- 577eda9: interface-catalog: add the missing `select-multiple-checkbox-tree` entry (S4.4/S8.4).

  `PROVISIONABLE_INTERFACES` had no entry for the checkbox-tree interface even though `select-multiple-checkbox-tree` is a real, resolvable interface id (`field-interface-mapper.ts` already has a `case` for it), `registry.json` already publishes it, and the component already ships from `@buildpad/ui-interfaces`. The catalog is what drives both in-repo pickers — `AddFieldModal` (via `provisionableInterfacesForType`) and `FieldPalette` (via `CATALOG_GROUPS`) — so until now a form author simply could not create a checkbox-tree field. It is also added to `CHOICE_INTERFACES` so the choices editor and the zero-choices save guard (`interfaceRequiresChoices`) treat it like the other choice-authoring interfaces.

  Both halves are new, and two limits are worth knowing rather than rediscovering later:

  - **The builder can only author a flat tree.** `ChoicesInput` is a `label=value` per-line textarea whose `Choice` is `{ text, value }`, while `TreeChoice` carries `children`. A tree field created through the form builder is therefore a single-level list; nested trees still have to come from DaaS-authored or hand-written `meta.options.choices`. `valueCombining` likewise has no editor and stays `'all'`.
  - **`types` mirrors `registry.json`, not the leaf's standalone capability.** That distinction is now documented in the catalog's module docstring.

  Supporting fixes so the new entry is actually sound end to end:

  - **`@buildpad/ui-interfaces`** — `SelectMultipleCheckboxTree` gained the `type` + normalize + re-serialize trio its two multi-select siblings already had. It is registered for `types: ['json', 'csv']` and the registry ships it standalone (`internalDependencies: []`), so a CLI-installed consumer renders it with no pipeline in front of it; a raw comma-string previously produced substring-matched reads via `String.includes`, character-spread writes, and a `TypeError: currentValue.filter is not a function` on the first uncheck. Tokens parsed out of a csv string are also mapped back to the declared choice value's type, so numeric choices on a csv column match instead of silently appending duplicates. A `null` value (the initial state of a nullable column) no longer crashes on mount, and the component now accepts a forwarded `aria-label` instead of announcing every tree field as "Tree selection".
  - **`@buildpad/ui-forms`** — `FormPreview.stories.tsx` had its own stale copy of `CHOICE_INTERFACES`, which would have rendered the new entry as "Choices option configured incorrectly" in the story that exists to prove every catalogued interface renders; it now imports the shared set. `FieldPalette` gained the `IconListTree` mapping `registry.json` already names, instead of falling back to the glyph already used by rich text.
  - **Tests** — the catalog is now pinned against `registry.json` in both directions, so a missing entry or a drifted `types` fails instead of shipping silently; the renderer-resolution check covers every declared type rather than only `types[0]`; and `csv` compatibility, previously unasserted, is now exhaustive.
  - @buildpad/types@1.11.1

## 1.10.0

### Patch Changes

- Updated dependencies [5981327]
  - @buildpad/types@1.10.0

## 1.9.3

### Patch Changes

- @buildpad/types@1.9.3

## 1.9.2

### Patch Changes

- @buildpad/types@1.9.2

## 1.9.1

### Patch Changes

- @buildpad/types@1.9.1

## 1.9.0

### Patch Changes

- @buildpad/types@1.9.0

## 1.8.1

### Patch Changes

- @buildpad/types@1.8.1

## 1.8.0

### Patch Changes

- @buildpad/types@1.8.0

## 1.7.0

### Patch Changes

- Updated dependencies [90dc795]
  - @buildpad/types@1.8.0

## 1.6.0

### Patch Changes

- @buildpad/types@1.6.0

## 1.5.0

### Patch Changes

- @buildpad/types@1.5.0

## 1.4.1

### Patch Changes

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

### Patch Changes

- Released in lockstep; no functional changes.

## 1.1.0

### Minor Changes

- **Version realignment to 1.x.** Consumer manifests written before per-package versioning recorded component versions as `1.0.0`, while packages were versioned `0.1.x`–`0.2.0` — so `npx buildpad outdated` could never detect updates (`1.0.0 >= 0.2.0`). All packages now release in lockstep from `1.1.0` so the upgrade mechanism works for every existing install.

### Patch Changes

- `getExplicitInterface`: the explicit `"input"` interface no longer hardcodes `type: "string"`, so the field's actual type (`integer`, `decimal`, …) reaches the `Input` component and numeric fields render as number inputs. Field options can still override `type`.

## 0.2.0

### Patch Changes

- Established per-package semver baseline. This package now carries its own independent version tracked via Changesets. Future releases will record component-level changes here so `npx buildpad outdated` and `npx buildpad changelog` can surface the relevant diff.

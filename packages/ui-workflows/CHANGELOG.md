# @buildpad/ui-workflows

## 3.13.0

### Minor Changes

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

- 1010c29: `WorkflowInbox` opt-in extras (WF-07, WF-08): `fields` / `fieldLabels` add record columns (the Engine's `item`); `showFilters` adds state / workflow / collection filters, and `state` / `workflowId` / `collection` fix them; `enableBulkReassign` adds row selection and a Reassign dialog that assigns the selected rows one by one, or every live instance matching the filters through the Engine's bulk reassign (`POST /api/workflow-instances/reassign`), with a user picker for the new assignee. Without the props the inbox is unchanged.
- 30d34eb: Upstream the Engine workflow and cron surfaces first built in a Studio copy, so `buildpad add --overwrite` keeps them. All additive; nothing changes for a DaaS backend or for a workflow that does not use them.

  - **Workflows (Engine only)**: published versions and the Publish dialog (`WorkflowVersionsCard`, `WorkflowPublishModal`), per-state timers and owning role (`WorkflowTimingCard`, `WorkflowStateEngineFields`), the instance's commands, assignee and timers (`WorkflowInstanceCommandsCard`, `WorkflowInstanceAssigneeCard`, `WorkflowInstanceTimersCard`), `WorkflowInbox` and `WorkflowCalendarsManager`; remark on a command. The Assign picker lists members of the owning role only, searched on the server. New `useWorkflowCalendars` hook, inbox/claim/release/assign/versions methods on `useWorkflowInstances` / `useWorkflowDefinitions`, types in `@buildpad/types`, helpers in `@buildpad/utils` (`workflow-engine`) and the `workflowsEngine` i18n namespace.
  - **Cron**: `CronManagedBadge`; a system-managed job (`managed_by`) offers only Run Now and clone.
  - **SystemToken**: opt-in `kindChoice` / `SystemTokenKindProvider` (Data API or MCP token) and the `systemTokenKind` helpers.
  - **CollectionForm**: optional `transformChanges` to shape the fields a save writes.

### Patch Changes

- 8f75b09: A workflow state can be saved without an SLA: clearing "Due after" clears its reminders. The state permissions picker is labelled "Policies", hides platform/admin policies behind "Show all policies", explains the records scopes and warns when "Own records only" is used without a user_created field. Owner role and scope field get plain descriptions.
- 3f4bb15: Timestamp fields (`timestamp with time zone`, no interface) show date and local time instead of a mis-parsed time only; the DateTime interface parses zoned ISO values as instants. The workflow instance assignment card shows the owning scope as a path of scope names (raw URI as tooltip).
- 8462dce: Workflow assignments: the form has a State field picker (the target collection's string fields, `status` by default; "The workflow writes the current state into this field") and sends `state_field` on create and update; the list shows a State field column ("Not set" when empty). `createAssignment` / `updateAssignment` return the answer's `meta.warnings` as `warnings`, and the form shows them after a save. Form builder: "Start from scratch" creates the `fb_` collection with the submission stamp columns `fb_form_key` and `fb_form_version` (`formStampFieldSpecs()`), and saving a form bound to an existing collection adds whichever of them it lacks (`missingFormStampFieldSpecs`). Both columns are left out of the palette.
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
- Updated dependencies [ac3caba]
- Updated dependencies [8f154eb]
- Updated dependencies [30d34eb]
  - @buildpad/types@3.13.0
  - @buildpad/utils@3.13.0
  - @buildpad/services@3.13.0
  - @buildpad/hooks@3.13.0
  - @buildpad/ui-table@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [edd6248]
  - @buildpad/services@3.12.0
  - @buildpad/hooks@3.12.0
  - @buildpad/ui-table@3.12.0
  - @buildpad/types@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/hooks@3.11.0
- @buildpad/services@3.11.0
- @buildpad/types@3.11.0
- @buildpad/ui-table@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/hooks@3.10.0
- @buildpad/services@3.10.0
- @buildpad/types@3.10.0
- @buildpad/ui-table@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/hooks@3.9.0
- @buildpad/services@3.9.0
- @buildpad/types@3.9.0
- @buildpad/ui-table@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0
  - @buildpad/hooks@3.8.0
  - @buildpad/ui-table@3.8.0
  - @buildpad/types@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/hooks@3.7.0
  - @buildpad/services@3.7.0
  - @buildpad/ui-table@3.7.0
  - @buildpad/types@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [4b2e73f]
  - @buildpad/utils@3.6.0
  - @buildpad/hooks@3.6.0
  - @buildpad/services@3.6.0
  - @buildpad/ui-table@3.6.0
  - @buildpad/types@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/hooks@3.5.2
- @buildpad/services@3.5.2
- @buildpad/types@3.5.2
- @buildpad/ui-table@3.5.2
- @buildpad/utils@3.5.2

## 3.5.1

### Patch Changes

- Updated dependencies [138dd01]
  - @buildpad/types@3.5.1
  - @buildpad/utils@3.5.1
  - @buildpad/services@3.5.1
  - @buildpad/hooks@3.5.1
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
  - @buildpad/hooks@3.5.0
  - @buildpad/services@3.5.0
  - @buildpad/types@3.5.0
  - @buildpad/ui-table@3.5.0
  - @buildpad/utils@3.5.0

## 3.4.1

### Patch Changes

- @buildpad/hooks@3.4.1
- @buildpad/services@3.4.1
- @buildpad/types@3.4.1
- @buildpad/ui-table@3.4.1
- @buildpad/utils@3.4.1

## 3.4.0

### Patch Changes

- Updated dependencies [7936cdf]
  - @buildpad/utils@3.4.0
  - @buildpad/services@3.4.0
  - @buildpad/hooks@3.4.0
  - @buildpad/ui-table@3.4.0
  - @buildpad/types@3.4.0

## 3.3.0

### Patch Changes

- Updated dependencies [54238ba]
- Updated dependencies [6fbf23e]
- Updated dependencies [0a2ed8a]
  - @buildpad/services@3.3.0
  - @buildpad/ui-table@3.3.0
  - @buildpad/hooks@3.3.0
  - @buildpad/utils@3.3.0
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

- Updated dependencies [1fc676e]
  - @buildpad/utils@3.2.0
  - @buildpad/hooks@3.2.0
  - @buildpad/services@3.2.0
  - @buildpad/ui-table@3.2.0
  - @buildpad/types@3.2.0

## 3.1.0

### Patch Changes

- Updated dependencies [45feba0]
  - @buildpad/types@3.1.0
  - @buildpad/hooks@3.1.0
  - @buildpad/utils@3.1.0
  - @buildpad/services@3.1.0
  - @buildpad/ui-table@3.1.0

## 3.0.0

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
  - @buildpad/ui-table@3.0.0

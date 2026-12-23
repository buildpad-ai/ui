# @buildpad/cli

## 3.13.0

### Minor Changes

- 4bf0e5b: Form builder: new field types and a submission view that is editable or read-only by the user's rights. Additive; existing `fb_definitions` render as before.

  - **Field types** (`kind` on a field config): `decimal`, `phone` (regex validation), `repeater` (repeating group: rows of child fields saved as a list in the extras JSON, new `Repeater` interface), `instruction` and `divider` (display-only, store nothing). Helpers `createFormElement`, `isDisplayElement`, `validateRepeaterRows` in `@buildpad/utils`.
  - **Edit by permission**: `DynamicForm access="auto"` shows an existing submission from its version, editable or read-only (per field) according to the user's rights, from the Engine's per-item rights endpoint (`GET /api/permissions/me/:collection/:id`); only on a backend without that endpoint is it worked out in the browser from `/permissions/me` (`rightsFromAccess`). `resolveItemRights` overrides both. Only ever narrows access.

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

- 30d34eb: Upstream the Engine workflow and cron surfaces first built in a Studio copy, so `buildpad add --overwrite` keeps them. All additive; nothing changes for a DaaS backend or for a workflow that does not use them.

  - **Workflows (Engine only)**: published versions and the Publish dialog (`WorkflowVersionsCard`, `WorkflowPublishModal`), per-state timers and owning role (`WorkflowTimingCard`, `WorkflowStateEngineFields`), the instance's commands, assignee and timers (`WorkflowInstanceCommandsCard`, `WorkflowInstanceAssigneeCard`, `WorkflowInstanceTimersCard`), `WorkflowInbox` and `WorkflowCalendarsManager`; remark on a command. The Assign picker lists members of the owning role only, searched on the server. New `useWorkflowCalendars` hook, inbox/claim/release/assign/versions methods on `useWorkflowInstances` / `useWorkflowDefinitions`, types in `@buildpad/types`, helpers in `@buildpad/utils` (`workflow-engine`) and the `workflowsEngine` i18n namespace.
  - **Cron**: `CronManagedBadge`; a system-managed job (`managed_by`) offers only Run Now and clone.
  - **SystemToken**: opt-in `kindChoice` / `SystemTokenKindProvider` (Data API or MCP token) and the `systemTokenKind` helpers.
  - **CollectionForm**: optional `transformChanges` to shape the fields a save writes.

### Patch Changes

- 42666b9: Installed `lib/buildpad/utils` and `lib/buildpad/services` barrels now export what the shipped form and workflow components import from them (format rules, file limits, field validation errors, form collection specs, Engine workflow helpers, `ApiRequestError`). The workflow-engine re-export is explicit instead of `export *`.
- 378dc33: api-routes / api-routes-engine: the item route and `forwardToEngine` pass `If-Match` on and the backend's `ETag` back (a stale update gets the 409); the collection route gains PATCH (collection meta, used by `markConfigCollections`); the Engine catch-all keeps `:` raw in a path segment so `form:<key>` set keys reach the Engine unencoded.

## 3.12.0

### Patch Changes

- edd6248: The content module (`/content/*`) works on Engine projects. It installs at `app/[lang]/content/`, outside the `(authenticated)` route group, so it never got a `DaaSProvider`: every call went to the Engine with no token and failed with `401 - No token provided.`, and the collection sidebar stayed empty (BP-E6380E). The `content-routes` layout now mounts `DaaSProviderWrapper` itself, and reuses a provider a parent layout already mounts, so a project that moved the folder under `(authenticated)/` does not get two. Install paths are unchanged. Run `buildpad upgrade` (or `buildpad add content-routes --overwrite`) to take the new layout.

  `apiRequest` names the cause when a request made with no `DaaSProvider` mounted gets a 401: it logs one `console.error` saying the page is probably outside the authenticated layout, and sets the new `ApiRequestError.hint` field. The error message is unchanged.

## 3.11.0

## 3.10.0

### Minor Changes

- 3408806: Customer hosts come from a branch variable, in Development and Production. In the tenancy mode `customer-tenants`, the `lib/customer-hosts.ts` that `external-oauth-engine-customers` writes no longer holds a hand-filled map. It reads the server variable `BUILDPAD_CUSTOMER_HOSTS`, JSON `{ "<slug>": "<tenant id>" }`:

  - The map comes from the Platform's Customers page: **Update and redeploy** writes it on each Amplify branch of the app and redeploys. There is one value per branch: Development's customers on `main`, Production's on `production`. The same code serves both Environments, and a new customer is served once the member presses Update and redeploy.
  - It is parsed once, on the server. A key that is not one DNS label, or a value that is not a non-empty string, is dropped. A missing, empty or unparsable value is the empty map (every customer host answers 404), logged once without the value.
  - The variable is server-only. It has no `NEXT_PUBLIC_` name, and nothing sends it to the browser.
  - The file also exports `tenantIdForSlug(slug): string | null`. `CUSTOMER_HOSTS` and `CUSTOMER_HOST_SUFFIX` keep their names and types, so `lib/oauth/tenant.ts` is unchanged. Set `CUSTOMER_HOST_SUFFIX` to the customer domain as before.
  - `amplify.yml`: on install, `add` writes `BUILDPAD_CUSTOMER_HOSTS` into `.env.production`, the only way a server variable reaches a Next.js app on Amplify Hosting at run time. The new line goes beside the `BUILDPAD_ONBOARDING_KEY` line, else after the last step that writes `.env.production`:

    ```yaml
    - '[ -z "$BUILDPAD_CUSTOMER_HOSTS" ] || echo "BUILDPAD_CUSTOMER_HOSTS=$BUILDPAD_CUSTOMER_HOSTS" >> .env.production'
    ```

    With no `amplify.yml` in the project, or none that writes `.env.production`, `add` prints this line for you to add. Library modules can now list such variables in the registry (`serverEnv`).

  **An app that committed a map should switch to the variable.** `lib/customer-hosts.ts` is the app's own file: the CLI never overwrites it, so an app installed with 3.9.0 keeps its hand-filled map. Note your `CUSTOMER_HOST_SUFFIX`, delete the file, and run `npx buildpad upgrade external-oauth-engine-customers`: it writes the generated file again (and treats the module's other files as any upgrade does). Set the suffix again, add the `amplify.yml` line above by hand (`upgrade` does not edit `amplify.yml`), and press Update and redeploy on the Customers page in each Environment. Avoid `add external-oauth-engine-customers` for this: a module named to `add` is copied over the app's edited files. An app that keeps its own lookup, such as `config/customer-hosts.ts`, can read the same variable, or re-export from this module.

  The `scope` mode, and a project whose `project.json` has no `tenancy` member, install `external-oauth-engine` with exactly the same files as before.

## 3.9.0

### Minor Changes

- 1092eeb: XAppHub sign-in at each customer's host for Engine projects with customer tenants. When `.buildpad/project.json` says `"backend": "engine"` and `"tenancy": "customer-tenants"`, `buildpad add external-oauth` (and `add external-oauth-engine`, `add --with-api`) now installs the new lib module `external-oauth-engine-customers`. It signs each person in to the customer whose host the request came to, `<slug>.<customer domain>`, and no longer sends everyone to the Blueprint tenant:

  - `lib/oauth/tenant.ts` resolves the host (first `x-forwarded-host` entry, else `host`; lower case, port dropped) against the app's slug map `lib/customer-hosts.ts`. The CLI writes that map once, empty, and never overwrites it. Fill it from `get_project_detail` `customers[]`, or re-export the app's existing map (for example `config/customer-hosts.ts`).
  - The sign-in start route answers 404 for a customer host that is not in the map, before any redirect. `redirect_uri` is the customer host's own origin, so the person comes back to that host. The bare host keeps today's origin.
  - The callback resolves the host again, never from `state` or the query. It sends the customer's tenant id as `X-Tenant-Id`, the Blueprint (`NEXT_PUBLIC_BUILDPAD_TENANT_ID`) on the bare host, and answers 404 on an unknown customer host.

  **Before you install it:** a `customer-tenants` app needs the project's XAppHub sign-in at customers confirmed on the Platform first. A project Admin confirms it on the Customers page, and `get_project_detail` then reports `externalSignIn.customers.reached: true`. Until then each customer's Engine does not trust the app's XAppHub client and refuses the sign-in. Each customer's callback URL must also be registered in XAppHub; the Platform's Connectors page lists them.

  The `scope` mode, and a project whose `project.json` has no `tenancy` member, install `external-oauth-engine` with exactly the same files as before. `upgrade` does not switch modules: on a customer-tenants project that still has `external-oauth-engine`, it prints the `add` command that switches. Registry files can now be marked `adoptOnce`, which means written once and never overwritten by `add --overwrite` or `upgrade`.

## 3.8.0

### Minor Changes

- 60b6390: An idle tab no longer shows "Could not load …" until it is reloaded. `DaaSConfig` gains `renewToken`: on a 401, `apiRequest` gets a new token once and retries. `DaaSProvider` re-reads its stored token when the tab comes back and every 4 minutes. `api-routes` (and `api-routes-engine`) now install `app/api/auth/token` and `lib/daas-token`, and `DaaSProviderWrapper` renews an expired or missing browser token from the server's session, reloading to the login page only when there is no session at all.

### Patch Changes

- 2621772: New `@buildpad/ui-notifications` package (registry component `notifications`): one notification bell and inbox for every Buildpad app, with an unread badge, a filtered inbox and a detail pane to reply and act, behind a small adapter. `@buildpad/utils` gains the notifications i18n strings, `@buildpad/ui-comments`' comment mail service can also create in-app notifications (off by default), and the CLI maps `@buildpad/ui-notifications` imports to `components/ui/notifications`.

## 3.7.0

### Minor Changes

- d67b55a: New Comments module (`@buildpad/ui-comments`, CLI target `comments`; recipe at /comments): comments for any record. `CommentsKit` shows threads with replies at any depth (the indent shrinks per level), a comment box with bold, italic, underline, bullets and an emoji picker (Ctrl/Cmd+Enter sends, Esc cancels, Enter continues a list), @mentions, and one-click emoji reactions from a fixed list of twelve, with counts, names in the tooltip and optimistic updates that roll back on a failure. Posting, replying and reacting never blank the list: it stays on screen and is replaced quietly. Comment text is rendered as React nodes only, so a comment cannot inject markup. Keyboard and screen readers: the emoji and reaction pickers take focus when opened from the keyboard and give it back on Esc; focus returns to the control that opened the editor, a reply box or the delete confirmation when it closes; loading, uploads, refused pictures, copied links and the picture viewer's paging are announced; and the title is a heading (`headingLevel`, default 2) that names the section.

  The kit talks to its data through a `CommentsAdapter`. `itemsAdapter` is the default: it reads a whole thread in two requests (the top-level comments, then every reply by `root`, with the reactions nested), writes through the app's `/api/items/...` routes under the signed-in user's own permissions, and uses the column names of the `add-comments` skill (`parent`, `root`, `author`, `body`, `photos`, `created_at`; reactions with `emoji`, `reacted_by`, `target_comment`), all overridable. The skill's create hook stamps the author, the thread root and the access. Comments are immutable unless the adapter offers `edit`, `remove` or `resolve`; without `react` the chips are read-only; a viewer who may not comment sees the list and the chips only.

  Strings come from the new `comments` namespace of the shared dictionary (English and Bahasa Indonesia); overrides via `BuildpadI18nProvider` or the component's `translations` prop. The CLI gains a `collaboration` category. @mentions: typing `@` searches people after a short pause (`/api/users`, or your own function), arrow keys and Enter or Tab choose, Esc closes the list; a mention is stored in the text as `@[Name](user:<uuid>)` (the add-comments skill's format), shown as a chip, and your own stands out. At most ten people per comment. The create hook decides who may be mentioned. Pictures: a picture button and paste from the clipboard (a screenshot works), PNG, JPEG, GIF or WebP up to 10 MB and at most 20 per comment (SVG is refused), uploaded to `POST /api/files` and stored as file ids in `photos`, shown as thumbnails that open a viewer with previous, next and arrow keys; a picture alone is a valid comment, and Send waits while one is uploading. `itemsAdapter({ images: true })` turns it on. Notification emails ship as DaaS code in the package's `schema/` folder, not as browser code: a custom service (`comment_mail`) and two create hooks that email the people mentioned in a new comment and the author of the comment that was answered (never the author themself, never twice for one comment, skipping inactive people and addresses that cannot receive mail, every value HTML-escaped, never affecting the comment, sending nothing until `CONFIG` says who may be emailed, and keeping the commenter's address out of Reply-To unless `replyToAuthor` is set). They are pasted into a DaaS (`schema/README.md` has the steps) and were tested in a sandbox built like the DaaS's, not against a real DaaS or mail server. Not in this version: an unread marker, a Mentioned page, and a log of sent emails.

## 3.6.0

### Minor Changes

- 4b2e73f: New AI Chat module (`@buildpad/ui-chat`, CLI targets `ai-chat`, `ai-chat-routes` and `ai-chat-proxy-routes`; recipe at /ai-chat): an assistant backed by a Chocolate Factory agent, as a docked side panel (`AiChatPanel`, which docks beside the page from 75em through `--bp-ai-chat-offset`) or a floating widget (`AiChatWidget`), opened by `AiChatButton` and ⌘I / Ctrl+I through `AiChatProvider`; `AiChat` is the chat itself for other shells. Streaming Markdown answers, one working word while the agent searches, Stop, Try again, Copy answer, starter questions, recent chats, image attachments (paper clip, paste, drag and drop) and annotated screenshots of the page (the get-feedback region selector, snapdom capture and annotator). Ported from the Buildpad Platform's Ask AI panel.

  Two backends: `chocolateFactoryBackend` calls the agent from the browser (streams on Amplify Hosting; stateless mode with transcripts kept in local storage, because Chocolate Factory's CORS headers don't expose `X-Conversation-Id`; the key is visible to the browser), with its settings from `GET /api/ai-chat/config` (`ai-chat-routes`) via `useChocolateFactoryConfig`; `routeBackend` posts to the app's own `POST /api/ai-chat` and `GET /api/ai-chat/history` (`ai-chat-proxy-routes`), which keep the key on the server and the conversation in Chocolate Factory behind HMAC-signed tokens (`AI_CHAT_SECRET`), and stream only on a long-lived Node server.

  Strings come from the new `chat` namespace of the shared dictionary (English and Bahasa Indonesia); overrides via `BuildpadI18nProvider` or the components' `translations` prop. The CLI pins `ai` ^5.0.282 (the first to accept the `finishReason` Chocolate Factory sends on its stream's finish chunk), `@ai-sdk/react` ^2.0.285, `react-markdown`, `remark-gfm`, `use-stick-to-bottom` and `@zumer/snapdom`.

## 3.5.2

### Patch Changes

- ec3c72e: Engine projects (`.buildpad/project.json` `"backend": "engine"`): `bootstrap`, `add api-routes` and every route module that depends on it (`files-routes`, `users-routes`, …) now install `api-routes-engine`, so the Files module works with a non-admin user. `DaaSProviderWrapper` calls the app's own `/api` routes (`url: ""`) instead of the Engine, which refuses credentialed cross-origin requests; new proxy routes `/api/users/me` and `/api/files/signed-url` (with `lib/api/forward.ts`), and a catch-all `app/api/[...path]` that forwards every other `/api` path to the Engine, so the Users, Roles, Policies, Workflows and Cron modules reach it too; `/api/assets/:id` forwards to the Engine's `/api/files/assets/:id`; the login page has no password-recovery link. `external-oauth-engine` depends on and replaces `api-routes-engine`. An unmodified copy of an earlier `api-routes` install is replaced; `upgrade` does not switch it.

  Both backends: the login page uses the Buildpad `Input` with plain state validation instead of `@mantine/form` / `TextInput` / `PasswordInput` (`api-routes` now installs the `input` component), and `/api/assets/:id` passes `Content-Disposition`, `Content-Length`, `ETag` and `Last-Modified` through, so Download saves the file under its name.

  Dependency installs in a project with no lockfile use `pnpm add` (as bootstrap's own install step does) instead of `npm install`, so `bootstrap` no longer leaves a `package-lock.json` beside `pnpm-lock.yaml`.

## 3.5.1

## 3.5.0

### Minor Changes

- 248298c: The `AuthenticatedShell` account menu moves from the bottom of the sidebar to the top right of the header. The trigger shows the user's avatar, name and a chevron (the avatar alone below `sm`), and the menu opens underneath with the name and email at the top. The new `.bp-header-user-button` style ships in `app/globals.css`; `.bp-user-profile-button` stays for shells generated before this change. Existing apps pick up the new shell when they re-add `components/layout/AuthenticatedShell.tsx`.
- 86f8e3b: Rebrand the design system to BuildPad "Ink & Ember", aligned with buildpad.ai. Default buttons are now ink pills and badges default to the light variant. The brand orange (`#fd7f15` / `#e86a00`) marks interactive state and focus. Neutrals are cool greys, and headings use Inter Tight. Mantine's built-in `red` / `green` / `yellow` / `blue` / `orange` hues now resolve to the semantic danger / success / warning / info / primary scales. Light, outline and dark-mode filled variants are tuned for WCAG AA. Adds `--ds-cta-*`, `--ds-focus-border`, `--ds-shadow-xs` and `--ds-letter-spacing-*` tokens; `--ds-brand-navy-*` remain as deprecated aliases. Existing apps pick it up with `buildpad upgrade --design`. Components that used blue for "selected" states now use the theme primary.

  Theme fixes in the same release:

  - Default tabs get a 1px hairline rail and a square-ended ember indicator.
  - Every input, not just TextInput / NumberInput / Select, gets the shared field-label style.
  - Subtle ActionIcons keep the neutral hover wash, and filled ones keep their own hover colour.
  - Unchecked Checkbox / Radio stay visible in dark mode.
  - Checked Checkbox.Card / Radio.Card get the ember selected wash.
  - Pagination's first / previous / next / last controls have accessible names.
  - The sign-in hero no longer mentions Tailwind slate.

### Patch Changes

- 07a9608: Accessibility fixes in the shipped theme and root layout (WCAG 2.2 AA):
  - Coloured text (`<Text c="green">` and the other theme colours) uses the AA text stop in light mode, as it already did in dark mode. It was the fill stop (~3.2–3.8:1).
  - An Avatar inside a Timeline bullet (an activity feed) sits on the surface colour instead of Mantine's gray fill, so its initials read 4.7:1 instead of ~3.7:1.
  - Calendar days from the previous / next month are no longer faded to 50% opacity (~2.3:1); they use the placeholder colour (5.2:1 light).
  - Date-picker header controls, TimePicker segments and the ColorInput eyedropper button get accessible names by default.
  - The root layout no longer sets `user-scalable=no`, so pages can be pinch-zoomed.

## 3.4.1

### Patch Changes

- 863f123: The Engine sign-in templates (`external-oauth-engine`) now name the product XAppHub instead of My Apps.

  The login button says "Continue with XAppHub", and the sign-in error messages, the `/auth/pending-access` page and the server messages say XAppHub. This is display text only: the `my-apps` provider sent to `signInWithIdToken`, the `/api/auth/oauth/my-apps` route, the `OAUTH_*` and `MY_APPS_*` variables, file names and the module name are unchanged. `buildpad upgrade` offers the new files; unmodified copies update cleanly.

## 3.4.0

### Minor Changes

- 0ccdfb8: My Apps sign-in on an Engine project: the `external-oauth-engine` lib module.

  `buildpad add external-oauth`, `add --with-api` and `bootstrap` read the project's backend from `.buildpad/project.json` (then `.buildpad/backend-answer.json`). On an Engine project they install `external-oauth-engine`:

  - `GET /api/auth/oauth/my-apps` starts the authorization-code flow with PKCE, a random `state` and a raw nonce kept in one httpOnly cookie, and sends My Apps the nonce's SHA-256 hex.
  - `GET /api/auth/callback` checks `state`, exchanges the code server-side with `OAUTH_CLIENT_SECRET`, and signs in to the Engine with `supabase.auth.signInWithIdToken({ provider: 'my-apps', token, nonce })` on a client that sends `X-Tenant-Id`. It writes the session cookies in the format `lib/supabase/*` reads, and clears the flow cookie on every answer. No service-role key, admin API, magic link or role write; no token is logged.
  - An account the Engine created on its first sign-in holds no role: its session is ended and the user lands on `/auth/pending-access`. The Engine's refusals (`invalid_credentials`, `user_banned`, unavailable) become `?error=` codes that the Engine `OAuthLoginButtons` explains.

  The module replaces unmodified copies of `external-oauth`'s files and api-routes' callback, keeps edited ones (with a warning), and supersedes `external-oauth` in `buildpad.json`. A Supabase project, or one that records no backend, still gets `external-oauth`, unchanged. `upgrade` on an Engine project that still has `external-oauth` says how to switch.

### Patch Changes

- 0968c74: Password sign-in on an Engine project names the project's tenant.

  `lib/supabase/server.ts` (installed by `supabase-auth`) sends `X-Tenant-Id: $NEXT_PUBLIC_BUILDPAD_TENANT_ID` as a supabase-js global header when that variable is set. `POST /api/auth/login` signs in through this client, so the Engine's `/auth/v1/token?grant_type=password` now binds the session to the app's tenant instead of choosing one by its own rule. Every other server call through `createClient()` sends it too; the Engine consults it only on requests without a session token.

  On a Supabase project the variable is unset and the client is created with the same options as before. `buildpad upgrade` offers the new file; an unmodified copy updates cleanly.

## 3.3.0

## 3.2.0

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

- 0578a05: The Cron Jobs module is installable: the `cron-management` registry component and the `cron-routes` lib module. `buildpad add cron-routes` installs the whole feature.

  **Registry and CLI**

  - `cron-management` (category `admin`, not part of `add --all`): the 20 source files of `@buildpad/ui-cron` under `components/ui/cron-management/`; depends on the `types`, `hooks`, `services` and `utils` lib modules and on the `vtable` and `input-code` components (`input-code` is the built-in code editor). No new npm dependency.
  - `cron-routes`: two pages under `app/[lang]/(authenticated)/` — `/cron` (`CronJobsManager`) and `/cron/[id]` (`CronJobDetail`; `/cron/new` creates) — and one sidebar entry, Cron Jobs (`IconClock`), in the Automation section the workflow routes use. The app dictionary gains `app.nav.cron`; an existing app gets it from `buildpad upgrade i18n`, and the sidebar shows the English label until then.
  - The editor does not navigate, so the installed detail page moves to `/cron/<id>` of the stored job in `onCreated`, as the reference admin UI does. After a save of an existing job it stays on the editor.
  - `@buildpad/ui-cron` imports are rewritten to `@/components/ui/cron-management` (subpaths kebab-cased).
  - `@buildpad/mcp` embeds the same registry, so `list_components`, `list_lib_modules` and `copy_component` serve both entries.

  Docs: the Cron Jobs Module Recipe page (install, the two routes, component props, the `renderCodeEditor` slot with an example of a syntax-highlighting editor, permissions on `daas_cron_jobs`, both backends, prerequisites).

## 3.0.0

### Major Changes

- 37df067: `collection-form`, `collection-list`, `list-m2a`'s `JunctionItemForm` and the relation hooks read interface ids through the interface manifest's predicates instead of their own id lists. Each accepts exactly the ids it accepted before:

  - `CollectionForm` and `CollectionList`: their two copies of `NON_FLAT_RELATIONAL_SPECIALS` + `NON_FLAT_RELATIONAL_INTERFACES` became one utils helper, `isNonFlatRelationalField()` (an m2a/m2m/o2m special, or the list-o2m/list-m2m/list-m2a interfaces); the two `selfPersistingInterfaces` sets became `isSelfPersistingInterface()` (files); the alias-field presentation check became `isRenderedPresentationInterface()` (presentation-divider, presentation-notice).
  - `JunctionItemForm` keeps any `presentation-*` alias field through `isPresentationLikeInterface()`.
  - `useRelationO2M`, `useRelationM2M` and `useRelationM2A` check the field through `isRelationListInterface()` (`one-to-many` is still accepted by `useRelationO2M`).

  These files import the predicates from the utils barrel (`@/lib/buildpad/utils`), so they need the 3.0 utils lib, which the 3.0 `buildpad upgrade` brings along with them.

  The `hooks` lib module now declares `utils` in its `internalDependencies` (registry metadata only; no file moves). Its sources import `@buildpad/utils` directly, and until now `utils` was reachable only through `services`. Installing `hooks` behaves the same, because `services` already pulled `utils` in.

- 9544e24: Add the interface manifest, `lib/buildpad/interface-manifest.ts`: one data table of field-interface identity, with an entry per interface id (aliases, registry component, component export name, compatible field types, group, behaviour flags, form-builder picker descriptor, loading class). The interface tables that were kept by hand are derived from it, under their old names and with their old values. How stored records render does not change.

  - `getFieldInterface` resolves the legacy alias ids (`textarea`, `wysiwyg`, the xtremax workflow ids, …) through `normalizeInterfaceId()`; they are no longer extra `case` labels. The switch first sees the id with only the registry aliases resolved (as in 2.6), so a `case` a project added for a legacy id or its own variant is still reached; only an id no case names falls back to its manifest renderer id. `REGISTRY_INTERFACE_ALIASES`, the concealing set, `CHOICE_INTERFACES`, `PROVISIONABLE_INTERFACES` and `isPresentationField` are derived from the manifest.
  - The utils barrel exports the manifest and its helpers (`INTERFACE_MANIFEST`, `normalizeInterfaceId`, `getInterfaceManifestEntry`, `interfaceHasFlag`, `isPresentationInterface`, `isNonFlatRelationalInterface`, `isSelfPersistingInterface`, `isRelationListInterface`, …), and the field-level `isNonFlatRelationalField(field)` (an m2a/m2m/o2m special or a list-o2m/m2m/m2a interface).
  - `InterfaceGroup` gains `'system'`, the registry group of `system-permissions` (a `Record<InterfaceGroup, …>` needs a `system` key). The `InterfaceType` literals the mapper never returns (`textarea`, `number`, `uuid`, `list-m2o`) are marked `@deprecated` and kept.
  - `interface-registry`, `define-interface` and `load-interfaces` are deprecated: nothing populates that registry and VForm never reads it. They stay exported. With the new `'system'` group, `InterfaceRegistry.getGrouped(true)` returns 8 groups (it used to drop `system` interfaces) and `getInterfacesForApi` names that group "System".

  Upgrade with the 3.0 CLI, which upgrades an entry's dependencies with it; see docs/MIGRATION-3.0.md.

- 60ae923: Break the ui-form → ui-interfaces → ui-collections → ui-form package cycle with a relational UI context.

  - New lib file `lib/buildpad/services/relational-ui-context.tsx` (`@buildpad/services/relational-ui-context`): `RelationalUIProvider`, `useRelationalUI`, `mergeRelationalUI`, `missingRelationalUI` and structural slot types for `CollectionForm`, `CollectionList` and `FormRenderer` (VForm). Nested providers merge; `defaults` only fill slots nothing above supplies. Also re-exported from the services barrel.
  - `ListO2M`, `ListM2M`, `ListM2A` and `JunctionItemForm` no longer import `@buildpad/ui-collections` / `@buildpad/ui-form`. They take those components from a new optional `components` prop, then the relational provider, and render each in its own Suspense boundary (new `components/ui/list-m2a/relational-slots.tsx`). With no provider they render a translated alert (`interfaces.relationalUI`, en + id) and hide the create / select / edit actions whose dialog component is missing; listing, removing and reordering still work.
  - `CollectionForm` supplies `{ CollectionForm, CollectionList (React.lazy), FormRenderer: VForm }` to the fields it renders; `VForm` supplies `{ FormRenderer: VForm }`. Both only fill slots a provider above did not choose. `collection-form` now declares `collection-list` as a registry dependency.
  - New `CollectionsRelationalProvider` (exported from `collection-form`) for standalone relational interfaces and standalone `VForm`s with relational fields. The CLI's `/content` layout template and `FormPreview`'s offline VForm use it.
  - Standalone `<ListO2M>` / `<ListM2M>` / `<ListM2A>` and plain `<VForm>`s with relational fields must now be wrapped in a provider (or given `components`) to create, select or edit related items. See docs/MIGRATION-3.0.md.
  - Monorepo: `@buildpad/ui-interfaces` drops its peer/dev dependencies on `@buildpad/ui-collections` and `@buildpad/ui-form`; the root build is utils first, then `pnpm -r build`; `packages/ui-collections/dist` is no longer committed; `pnpm graph:check` allows no package cycle.

- 0620c1b: The scaffolded authenticated route-group layout (`app/[lang]/(authenticated)/layout.tsx`, lib module `api-routes`) wraps every authenticated page in `CollectionsRelationalProvider` (imported from `@/components/ui/collections-relational-provider`, which loads the form components on demand), so standalone `ListO2M` / `ListM2M` / `ListM2A` and plain `VForm`s with relational fields work on any authenticated page. `api-routes` therefore declares `collection-form` as a registry dependency. `add --with-api` (and `bootstrap`) now install the components the API lib modules declare, and `add <lib>` also installs the components of lib modules it pulls in that are not installed yet (e.g. `add external-oauth` → `api-routes` → `collection-form`). A 2.6 project with `api-routes` but without `collection-form` must run `buildpad add collection-form` after upgrading. docs/MIGRATION-3.0.md also says to use a plain `buildpad upgrade` for the 3.0 upgrade: `upgrade <name>` does not co-upgrade dependencies yet.
- bd52d96: `buildpad upgrade` brings the dependencies of what it upgrades.

  The new source of an entry imports the new source of the entries it depends on, so upgrading one entry alone could leave a project that does not compile (3.0's `list-o2m` imports a services file and a `list-m2a` file that 2.6 does not have). `upgrade` now follows the registry's dependency lists (`internalDependencies`, `registryDependencies`) from every entry it upgrades, through components and lib modules alike:

  - An installed, out-of-date dependency is upgraded in the same run. Edited files go through `--strategy` as usual; nothing is overwritten silently.
  - A dependency the project does not have is installed and added to `components/ui/index.ts`. Until now only missing lib modules were installed, so a 2.6 project with `api-routes` but no `collection-form` had to run `add` by hand.
  - Up-to-date dependencies, and out-of-date entries nothing selected depends on, are left alone. `--force` re-syncs the selected entries only.

  The run lists what it brings along, and which entry needs it, before it writes anything. This applies to named entries, `--package`, a bare `upgrade` and `--all`; `--design` stays scoped to the design-system module. The new `--no-deps` flag upgrades only the selected entries, as before. `upgrade <name>` for a component the project does not have now installs it properly (it used to write the files without listing the component as installed).

  MCP: `get_upgrade_plan` and `apply_upgrade` follow the same rule. A named entry's plan includes its outdated component dependencies as well as lib modules, and lists `staleComponentDependencies` and `missingDependencies`. `apply_upgrade` names every dependency on the command line and runs the CLI with `--no-deps`, so the entries it checked (nothing newer than the server is moved backwards) are the entries the CLI touches; its result adds `componentDependencies` and `missingDependencies`. The option is now `includeDependencies`; `includeLibDependencies` is still accepted.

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

- 78f5d65: `parseDaaSError` reads a top-level `{ "message": "…" }` body.

  It knew `{ errors: [{ message }] }` and `{ error }` only. Both backends answer some refusals as `{ message }` — the workflow-transition 403, and the Go engine's transition envelope when it carries no `errors` — and those reached the user as the raw `API error: 403 - {"message":"…"}` string. `message` is read last, so a body that also has `errors` or `error` gives the same text as before.

- eddcba0: Permission filters fail closed.

  `filter-to-query` translated DaaS permission filters into Supabase queries by dropping whatever it could not express: an unknown operator, a relational path such as `{ owner: { id: { _eq: "$CURRENT_USER" } } }`, an `_in` whose value was not an array (every `_in: "$CURRENT_ROLES"`), or a dynamic variable it did not resolve. The query then ran without that restriction and returned every row — and static-token users run through the service-role client, so RLS did not catch it.

  Any filter the translator cannot enforce faithfully now throws `UnsupportedPermissionFilterError` (a 403 `PermissionError`). `getPermissionFilters` turns that into its deny-all filter; `applyFilterToQuery` throws it to the caller. Values inside `.or()` and `in.(…)` strings are quoted and escaped, closing a PostgREST filter-string injection.

  `$CURRENT_ROLES`, `$CURRENT_POLICIES` and `$NOW` are now resolved; `$CURRENT_USER.<field>`, `$NOW(<offset>)` and `$FOLLOW` deny.

  Behaviour changes to check against your permissions:

  - A filter that "worked" because part of it was silently dropped now denies.
  - `_contains` / `_ncontains` are substring matches, as the permission editor describes them. They were translated to array containment, which errors on text columns. `_nicontains`, `_istarts_with`, `_nistarts_with`, `_iends_with`, `_niends_with` and `_regex` are new.
  - `_empty` / `_nempty` match NULL or `''` (previously NULL only).
  - `_null` / `_nnull` require a boolean; `_eq: null` throws (use `_null`); an empty `_or: []` denies.
  - `$CURRENT_ROLE` for a user with no role denies (it resolved to `null`).

- b4030ca: More fail-closed fixes in `auth/enforcer` and `auth/session`, found while adding tests for them.

  - Only an explicit `true` grants: `check_permission` results and `admin_access` values such as `'false'`, `1` or `{}` used to count as granted/admin (in `enforcePermission`, `getUserPermissions`, `getPermissionFilters` and `isAdmin()`, which also returned the raw value).
  - `getUserPermissions` and `getPermissionFilters` ignored errors from the admin and policy lookups.
  - `getPermissionFilters` returned `undefined` — read by callers as "no filter", full access — for a permission row without a `permissions` key; any malformed row now denies.
  - `getAccessibleFields` passed a non-array RPC result through, so a bare `'*'` string granted every field.
  - An empty `Bearer ` token is rejected before any lookup.
  - The deny-all filter is now `id IS NULL AND id IS NOT NULL`. The old `id = '__DENY_ALL__'` made PostgREST answer 400 instead of an empty result on uuid and integer `id` columns.

  Known gap, not changed here: `daas_users.status` is only checked for static tokens, so a suspended user keeps a cookie/JWT session until it expires.

- cdb8c96: Fix three interface bugs the revived test suites caught.

  - **Tags**: pressing Enter split the typed tag on the letters E, n, t, e and r ("lowercase tag" became `low`, `cas`, `ag`). Mantine builds a regex character class from `splitChars`, and `'Enter'` was listed there as if it were a key name. Only `,` splits now; Enter still commits the tag.
  - **Color**: a color could not be typed into the hex field of a controlled form. The field was bound to `value`, which only changes on a complete, valid hex, so every keystroke was discarded. The field now keeps its own draft, re-syncs when `value` changes, and drops an unfinished draft on blur.
  - **Toggle**: with `showStateLabels`, the description and error text rendered twice.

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

- fdef931: The workflow button works as a form field again.

  - **Item id**: `VForm` hands every interface the record's key as `primaryKey`, but `WorkflowButton` read only `itemId`. Inside a form the button therefore got no id, treated every existing item as new, and showed the placeholder with no current state and no transitions. It now accepts `primaryKey` as well; `itemId` wins when both are given. Only the `workflow-button` component changes — `vform` is untouched.
  - **Failed transitions**: a transition the server refused (or that failed) was only logged to the console, so the button went back to the old state without a word. `useWorkflow().executeTransition` still rejects, and now also puts the failure in `errorMessage`, which the button shows. The next transition or refetch clears it. With the built-in fetch client the text is the HTTP status line (`HTTP error! status: 403`); the response body is not read yet.
  - **Instance lookup**: `useWorkflow` looked the instance up by `item_id` alone, so item 5 of one collection could show the workflow of item 5 of another. The lookup now filters by `collection` too. Lookups by `translationId` are unchanged.

- 42ab7ff: Data layer for a Workflows admin module: types, data hooks, editor logic and translations. No components yet.

  - **Types** (`@buildpad/types`, `workflow.ts`): `WorkflowDefinitionRecord`, `WorkflowAssignmentRecord`, `WorkflowInstanceRecord`, `WorkflowHistoryRecord`, the `workflow_json` document (`WorkflowJson`, `WorkflowJsonState`, `WorkflowJsonCommand` with `module_access_keys`, `sourceHandle` and `targetHandle`, `WorkflowJsonAction`), the create and update bodies, and `WorkflowListResult<T>`. The four collection names are constants (`WORKFLOW_COLLECTIONS`: `daas_wf_definition`, `daas_wf_assignment`, `daas_wf_instance`, `daas_wf_history`); gate on these, they are the names the API enforces. The older, narrower `WorkflowAssignment`, `WorkflowState` and `WorkflowInstance` types of `@buildpad/hooks`, and the workflow button's own types, are unchanged.
  - **Hooks** (`@buildpad/hooks`): `useWorkflowDefinitions` (list, load every page for a picker, get, create, update, delete), `useWorkflowAssignments` (list, get, create, update, delete) and `useWorkflowInstances` (list, get, full transition history). They work against both backends: list counts are read from `count`/`totalCount`/`totalPages` and from `meta.filter_count`/`meta.total_pages`, `data: null` is an empty page, and `page` and `limit` are always sent.
  - `WorkflowDefinitionRecord.workflow_json` is optional: both backends drop a field the caller's grant withholds, and the hooks do not put an empty machine in its place. `updateDefinition` sends a cleared description as an empty string, which both backends store (the Go engine ignores a `null` there).
  - **Typed errors** (`@buildpad/hooks`): every method of these hooks rejects with a `DaaSRequestError` whose `kind` is `notFound`, `forbidden`, `mfaRequired`, `unauthenticated`, `invalid` or `failure`, with the status, the backend's error code, and the readable message from `parseDaaSError`. A failed load is never an empty list, and a get never resolves without a record. `toDaaSRequestError`, `readDaaSListResponse`, `buildDaaSListQuery`, `readDaaSRecord` and `useDaaSRequest` are exported for other data hooks.
  - **Editor logic** (`@buildpad/utils`): `buildWorkflowCommand` and `buildWorkflowState` build what a dialog saves on top of the stored object, so keys the form has no field for (a command's `module_access_keys`) and the stored key order survive; `findWorkflowCommandProblem`, `findWorkflowStateProblem` and `findWorkflowDefinitionProblem` return what refuses a save, with a code to translate; `applyWorkflowStateSave` and `applyWorkflowCommandSave` apply a dialog's result to the document; `normalizeWorkflowJson` gives every command its `actions` and `policies` arrays; `isWorkflowFilterRule` and `parseWorkflowFilterRule` accept only an object of conditions (or none) as an assignment's filter rule. `clampPage` and `pageAfterRemoval` keep a paged list off a page that no longer exists after a delete.
  - **Translations** (`@buildpad/utils`): a `workflows` namespace with English defaults and the Indonesian catalog.

  `buildpad add hooks`, `add types` and `add utils` (and `upgrade`) install the new files.

### Patch Changes

- c25670f: Installing a registry entry on its own now installs everything its files import.

  - `add users-management` installs `vtable`: the users, roles and policies tables import it, so a project without it failed to compile.
  - `add content-routes` installs `content-layout`, `content-navigation`, `collection-list` and `collection-form`, which its pages import.
  - `api-routes` depends on the `hooks` lib module: `components/DaaSProviderWrapper.tsx` imports `@/lib/buildpad/hooks`. A project that already has `api-routes` but not `hooks` gets it from `buildpad upgrade api-routes` (or `upgrade --all`, or `add hooks`); a plain `buildpad upgrade` does not install it, because no file of `api-routes` changed.
  - `@buildpad/mcp` embeds the same registry: `list_lib_modules` now lists `hooks` under `api-routes`, `copy_component` for `api-routes` (and for `external-oauth`, which depends on it) also returns the `hooks` files, and the `users-management` and `content-routes` entries list their new dependencies.

  The generated `components/ui/index.ts` no longer fails to compile when two installed components export the same name. With both `file-manager` and `users-management` installed, `DeleteConfirmModal` and `DeleteConfirmModalProps` were ambiguous under `export *` (TS2308), which broke `tsc` and `next build`. The barrel now re-exports each such name from the first component that provides it (alphabetical), and `add` lists them; import the other one by path, e.g. `@/components/ui/users-management`.

  Two gaps remain, because fixing them means moving a file to another entry: the `api-routes` logout route imports `@/lib/oauth/config` (install `external-oauth`, as `add --with-api` and `bootstrap` do), and the `services` module's `lib/module-access/enforce.ts` imports `@/lib/supabase/server` (install `supabase-auth`).

- 782bac3: `validate` and `fix` find files with tinyglobby instead of fast-glob. fast-glob brought in `braces`, which has an unpatched denial-of-service advisory (GHSA-vfj7-8cjw-p6xm), into every project that installs the CLI. Patterns are now relative to the directory being searched, so a project path with Windows backslashes is no longer read as glob escapes.
- 5c406c5: Safer installs and import rewriting.

  - **`add` no longer overwrites your edits.** When an installed component was outdated, `add` refreshed it in place if it looked unmodified, but it checked the wrong file: the path without `src/` in `srcDir` projects, and the `.ts` path for files it writes as `.tsx` (VForm's `types.ts`, `utils/*.ts`, `index.ts`, `list-m2a/render-template.ts`, …). An edited file then looked missing, and `add` replaced it. It now checks the file it actually wrote, and keeps any copy you changed.
  - **`validate` and `fix` find every leftover `@buildpad/*` import.** They used to look only for `from '@buildpad/…'` on one line, under `components/` and `lib/buildpad/`. They now also find dynamic `import()` (with webpack/Vite magic comments, import attributes or a template literal too), side-effect imports, `require()`, multi-line imports and imports after a `/* … */` comment on the same line, in every folder the CLI installs into (`app/`, `lib/`, `middleware.ts`, `types/`, …). They take those folders from the targets `buildpad.json` records, and ignore any target that is not a relative path inside the project (`../x`, `/x`, `**/x`, …), which `validate` reports as an `UNSAFE_TARGET` warning. Imports of the published `@buildpad/cli` and `@buildpad/mcp` packages in your own code are not reported.
  - **`fix` no longer renames your relative imports.** It rewrote VForm's `./FormFieldInterface` to `./form-field-interface`, and a file of yours that imports `./MyPanel` to `./my-panel`. It now changes only the `@buildpad/*` imports, in every file, and lists any import it cannot rewrite.
  - **Imports the CLI cannot place now fail the install.** A `@buildpad/*` import with no install target used to be copied unchanged and failed later in your build. `add` and `upgrade` now stop with an error that names the file, the line and the import.
  - Import rewriting now covers side-effect imports, `require()`, `declare module`, and `import()` of any package path. This includes `import('@buildpad/ui-interfaces/<name>')`, which lazily loaded interfaces need. Some package paths were mapped to files the registry never installs, and now map to the installed file: `@buildpad/utils/<module>`, `@buildpad/ui-table/<module>`, `@buildpad/ui-forms`, and PascalCase paths in `ui-collections`, `ui-files`, `ui-users` and `ui-interfaces/<name>/<Entry>`. No shipped file uses these paths today, so the files installed into your project do not change.

- 2b128f2: `upgrade`, `add` and `migrate` no longer end silently when they need to ask a question and there is no terminal (CI, a pipe, the MCP server's `apply_upgrade`).

  - The "Install missing dependencies automatically?" question was left pending: the process ended at it with exit code 0, before the command's summary and without saying how to install the packages. Without a terminal the CLI now lists the missing packages, prints the install command for the project's package manager and carries on. Nothing is installed unless `--yes` (or `bootstrap`) asks for it. A cancelled prompt counts as "no".
  - `upgrade` with the default `prompt` strategy did the same at the first locally-modified file, with files already written and `buildpad.json` not saved. Without a terminal it now acts as `--strategy=new-file`: your file is kept, the new version is written as `<file>.new`, and the entry stays pending. An explicit `--strategy` is honoured as before.

## 2.6.0

## 2.5.0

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

## 2.2.0

## 2.1.0

### Patch Changes

- 5bec3a1: CLI: install `@tiptap/core` alongside `rich-text-markdown`, fixing a build-blocking TypeScript error.

  `rich-text-markdown.tsx` declares a module augmentation (`declare module '@tiptap/core' { ... }`) to add the `markdown` property to TipTap's `Storage` type, but `@tiptap/core` was never listed as a direct dependency for the component — only pulled in transitively via `@tiptap/react`/`@tiptap/starter-kit`. A transitive dependency isn't enough for TypeScript to resolve the module for augmentation, so every project that installed `rich-text-markdown` (including via `bootstrap`, which installs all components) failed `next build` with:

  ```
  error TS2664: Invalid module name in augmentation, module '@tiptap/core' cannot be found.
  error TS2339: Property 'markdown' does not exist on type 'Storage'.
  ```

  `@tiptap/core` is now registered as a direct dependency of `rich-text-markdown` in the registry, pinned in the CLI's `DEPENDENCY_VERSIONS` map, and recognized by `fix`'s known-package list. That last part matters on its own: without it, `buildpad fix` would emit `declare module '@tiptap/core';` as an untyped-package stub, which replaces the real module and breaks the very augmentation this fixes.

  Note `@tiptap/core` is a _peer_ dependency of `@tiptap/react`, not a transitive one, so whether it reaches `node_modules` at all depends on the package manager's auto-peer-install and hoisting behaviour — it was never something the app could rely on.

  The same component also imports `@tabler/icons-react` (for `IconCode`/`IconEdit`/`IconPhoto`/`IconTable`/`IconHeading`) without declaring it; that is registered now too.

## 2.0.0

### Major Changes

- 2d8b838: Versioning and upgrade redesign: content-based staleness, pinned fetches, manifest v3.

  **Breaking: `buildpad.json` moves to schema v3.** Run `npx buildpad migrate` once
  after upgrading the CLI. An older CLI refuses to read a v3 manifest rather than
  silently dropping fields it does not understand.

  The CLI used to decide that a component was stale by comparing version numbers
  (`installed.version >= component.lastChangedIn`). That made correctness depend on
  `lastChangedIn`, which the registry build derives from full git history plus the
  tags present at build time — so a missing tag, a shallow clone, or a release-PR
  step done in the wrong order produced wrong answers. It now compares content.

  ### What changed

  - **Staleness is a hash comparison.** The registry has always recorded each
    file's `sourceSha256`; the manifest now records the same hash at install time.
    A file is stale when the two differ, or when a previous upgrade left it
    unwritten. No version, tag, or git history is consulted, so the same inputs
    give the same answer on any machine on any day.

  - **Every remote fetch is pinned to `v<cli version>`,** not to `main`. Between
    `1.10.0` and `1.11.1`, 119 source files changed on `main` while the registry
    still declared `1.10.0` — so `add` copied post-release content and recorded it
    under the previous release, and `upgrade --three-way` then merged against an
    ancestor older than what was actually installed. `npx @buildpad/cli@X.Y.Z` now
    resolves the same bytes on any day. `--ref <git-ref>` (or `BUILDPAD_REF`)
    overrides it for development, and whatever a fetch resolved to is recorded.

  - **The diff3 base is exact.** Each file records the ref it was fetched from,
    and `upgrade` fetches the base from that ref instead of guessing a tag from a
    version number. When the ref is unreachable the CLI writes a `.new` file and
    marks the entry `pending` rather than merging against the wrong ancestor.

  - **A partial upgrade is no longer recorded as complete.** Skipping a file or
    writing a `.new` keeps the file's old upstream hash and marks it `pending`, so
    `outdated` keeps reporting it. Previously the component version was advanced
    regardless and the skipped file never surfaced again.

  - **No prompt when upstream did not move.** A locally-modified file whose
    upstream hash is unchanged is left alone. It used to be offered for overwrite
    with byte-identical content whenever any sibling file in the component changed.

  - **Files removed upstream are kept and reported,** not deleted — they are the
    consumer's code — and are dropped from tracking so they stop reporting stale.

  - **`outdated` reports per file** (`changed upstream`, `pending`, `new file`,
    `removed upstream`) and hints when the CLI itself is behind npm's `latest`,
    since a pinned CLI is otherwise honestly "up to date" against its own registry
    forever. The npm check is advisory and skipped when npm is unreachable.

  - **`buildpad migrate` converts v2 to v3** by fetching the registry at
    `v<recorded version>` and copying out the real upstream hashes. Where that tag
    is unreachable it falls back to the current hashes and marks the files
    `pending`, so a guessed baseline cannot pass unnoticed.

  ### Release pipeline

  - `publish.yml` regenerates `registry.json` inside the changesets `version` step,
    so the bot's commit carries a registry that matches the bumped versions. This
    was a manual step in the release PR; forgetting it failed `registry:check`,
    and doing it before the bump wrote wrong `lastChangedIn` values.
  - Each publish now pushes one plain `v<version>` tag. Without it a release is
    unreachable to the pinned CLI. `scripts/backfill-release-tags.sh` creates the
    tags for the 17 historical releases.
  - The "quick publish (skip changesets)" procedure is removed. It is how
    `@buildpad/cli@1.11.0` reached npm with no tag, no changelog, and no commit.

  ### Other

  - Repository URLs point at `buildpad-ai/ui`; fetches no longer rely on the
    GitHub rename redirect from `microbuild-ui/ui`.
  - The CLI's duplicate `inferSourcePackage` is removed — it had already drifted
    from the registry generator's copy (missing `ui-forms/` and `ui-users/`). The
    CLI reads `sourcePackage` from the registry.
  - `lastChangedIn` remains in the registry as display data; no decision reads it.
    The "never release below 1.1.0" version floor is no longer needed.

## 1.11.1

### Patch Changes

- 56c14ae: CLI: fix a broken relative import the transformer never rewrote, and an implicit-`any` in the external-OAuth callback template.

  `normalizeImportPaths` only rewrote relative imports whose _first_ path
  segment was PascalCase (e.g. `../Upload/Upload` → `./upload`). A sibling
  import like `../select-icon/SelectIcon` — where the folder is already
  kebab-case but the filename is still PascalCase — never matched, so it
  shipped unrewritten even though `select-icon` is delivered as the flat
  sibling `components/ui/select-icon.tsx`, not a `select-icon/SelectIcon.tsx`
  directory. This broke every component that imports from `select-icon`:
  `select-dropdown`, `select-multiple-checkbox`, `select-multiple-dropdown`,
  and `select-radio` all shipped a `TS2307: Cannot find module
'../select-icon/SelectIcon'` on a fresh install. Both the static
  `from '../select-icon/SelectIcon'` and dynamic
  `import('../select-icon/SelectIcon')` forms are now flattened to
  `./select-icon`.

  `auth-callback-oauth-route.ts` (installed by the `external-oauth` lib
  module) left `setAll(cookiesToSet)` without the parameter type its sibling
  templates (`lib/supabase/server.ts`, `lib/supabase/middleware.ts`) already
  carry, producing three `TS7006`/`TS7031` implicit-`any` errors under strict
  mode.

- f4473b4: Fix `buildpad upgrade --all` (and bare `--force`) silently skipping installed lib modules.

  `--all` only populated `targetComponents`, never `targetLibModules`, so lib-module files
  (`lib/buildpad/utils/index.ts`, `lib/buildpad/types/index.ts`, `design-system`, etc.) were
  never re-synced no matter what flags were passed — only named components were. This is why
  running `upgrade --all --force` after a barrel-export fix landed upstream did not pick up
  the fix: the export lives in a lib module, and `--all` never even attempted to touch it.

  `--all` and bare `--force` now also resolve `targetLibModules` from `config.installedLib`,
  matching how `--design` and the default (no-flag) outdated-detection path already do.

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

- c1ac731: CLI: stop CloudFront from caching authenticated pages, and fix every redirect and OAuth `redirect_uri` that was built from the server's internal address.

  Two template defects surfaced in production behind AWS Amplify/CloudFront:

  - `middleware.ts` never set `Cache-Control`, so CloudFront (and any shared cache) stored authenticated pages for a year with no `Vary: Cookie` — one signed-in user's response could be served to a different visitor. It now sets `Cache-Control: private, no-store, must-revalidate` on every response.
  - Redirect targets were built from `request.url` / `request.nextUrl.origin`, which behind a reverse proxy resolves to the compute process's own `localhost:3000` rather than the app's real public address. `NextResponse.redirect()` always emits an absolute `Location` header computed server-side — it is never resolved client-side by the browser — so every affected redirect sent users to `https://localhost:3000/...`.

  **New shared module: `lib/origin.ts`** (installed by `supabase-auth`, on which `api-routes` and `external-oauth` both depend). It exports:

  - `publicOrigin(request)` — resolves the app's real public origin, preferring `NEXT_PUBLIC_HOST_ORIGIN` / `HOST_ORIGIN`, then the first hop of `x-forwarded-host` / `host` (ignoring loopback addresses), then `request.nextUrl.origin`. The protocol falls back to the request's own rather than assuming `https`, so dev servers bound to a LAN IP or `127.0.0.1` keep working.
  - `publicUrl(request, path)` and `safeRelativePath(path)`.

  Set `NEXT_PUBLIC_HOST_ORIGIN` to your app's public origin (e.g. `https://app.example.com`) in production. Without it the resolution falls back to request headers, which are client-supplied unless your proxy overwrites them.

  All redirect and `redirect_uri` construction now goes through it:

  - `api/auth/logout` (`GET` and `POST`) — redirects and the IdP `post_logout_redirect_uri`.
  - `api/auth/callback` (both the Supabase-native and `external-oauth` versions) — every error redirect, plus the `redirect_uri` sent during token exchange.
  - `api/auth/oauth/[provider]` — the `redirect_uri` sent to the IdP's authorize endpoint. This one must byte-match the value the callback route sends and the URI registered with the provider, so external OAuth sign-in was broken behind a proxy in exactly the same way logout was.
  - `lib/supabase/middleware.ts` — the unauthenticated-user redirect to `/login`, which fires on every protected page load.

  Also fixes an open redirect in both callback routes: `?next=` (and the OAuth flow's `returnTo`) were resolved against a URL base, so `?next=https://evil.example` produced a redirect off-site. They are now constrained to absolute paths on the app's own origin.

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

## 1.9.3

## 1.9.2

## 1.9.1

## 1.9.0

## 1.8.1

### Patch Changes

- c9c8473: `buildpad upgrade` now installs npm dependencies that a new component or lib-module version introduces. Previously it copied the new source but never checked the registry-declared `dependencies`, so an upgrade could leave the app with unresolvable imports (e.g. rich-text-markdown 1.8.0 added `@tiptap/extension-table`, `tiptap-markdown` and `marked`). Missing deps are now detected after upgrading, pinned to their tested ranges, and installed with the package manager the app's lockfile implies — with confirmation, or automatically under `--yes`; `--dry-run` lists what would be installed. The dependency pin map moved to a shared util used by both `add` and `upgrade`, and gained pins for `@tiptap/extension-table`, `tiptap-markdown` and `marked`.

## 1.8.0

## 1.7.0

### Minor Changes

- 6db435b: `add` no longer silently keeps stale copies of already-installed components.
  When a requested component or a transitive `registryDependencies` entry is
  installed at a version older than the registry's `lastChangedIn` for it:

  - **Unmodified copy** (every recorded file matches its install-time sha256, or
    is missing from disk) → refreshed in place automatically, with an info line.
    This makes one-step installs like `add users-routes` pick up updated
    dependencies (e.g. `system-permissions`) instead of leaving the old copy.
  - **Locally edited copy** → kept untouched, with a warning that names the
    versions and points at `npx buildpad upgrade <name>` (three-way merge).
    A direct interactive `add <name>` additionally offers an explicit
    discard-and-overwrite prompt.

  Up-to-date and pre-tracking (v1 / no install record) components keep the
  previous skip behavior. Lib modules are unchanged (they already self-heal on
  missing files); content-stale lib modules remain a `buildpad upgrade` concern.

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

## 1.6.0

### Minor Changes

- Add the `form-builder` component and `forms-routes` module scaffolds for the new Dynamic Form Builder (`/forms`, `/forms/new`, `/forms/[id]`, `/forms/[id]/fill`), standardized on "form" terminology with breadcrumbs and improved empty/creation UX. The `AuthenticatedShell` header now derives a breadcrumb from the route for pages not in the sidebar nav.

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

## 1.4.1

## 1.4.0

### Minor Changes

- Bootstrap now renders `AuthenticatedShell` by default: the generated `app/(authenticated)/layout.tsx` wraps pages in the app shell, and the home page is scaffolded at `app/(authenticated)/page.tsx` so `/` shows the header + sidebar after login.
- `api-routes` now depends on `design-system`, so the shell component is always present when the auth layout is installed.

## 1.3.1

### Patch Changes

- Fix scaffolded `app/layout.tsx` not importing `@mantine/dates/styles.css` — the `datetime` calendar rendered unstyled/inline. `@mantine/dates` + `dayjs` are now always installed.

## 1.3.0

### Minor Changes

- Add `buildpad upgrade --design` and make the design foundation a registry-tracked `design-system` lib module (design tokens, globals, theme, ColorSchemeToggle, AuthenticatedShell). `init`/`bootstrap` install it tracked; `outdated` reports it; three-way merge preserves local token edits.
- Generalize `upgrade` to handle lib modules (not just components), with an adoption path for projects that predate tracking.
- Fix bootstrap gap: install the `external-oauth` module during `--with-api`/`--all` so the api-routes auth handlers can resolve `@/lib/oauth/*` (previously `next dev` failed with "Can't resolve '@/lib/oauth/config'").
- build-registry now stamps lib modules with version/lastChangedIn; registry.json is bundled into the CLI for offline `init`.

## 1.2.0

### Minor Changes

- Ship a generic `AuthenticatedShell` app-shell template (`.bp-*` design-token styles) in the scaffold, alongside the schema-driven `ContentLayout`.
- Fix `buildpad init`/`bootstrap` producing a project that fails `next dev` with "Cannot resolve '@supabase/ssr'": the minimal scaffold now declares the always-installed auth layer (`@supabase/ssr`, `@supabase/supabase-js`, `jose`).
- npm publishing support with remote GitHub-raw registry resolver (auto-detects local vs published).

## 1.1.0

### Minor Changes

- **Version realignment to 1.x.** Consumer manifests written before per-package versioning recorded component versions as `1.0.0`, while packages were versioned `0.1.x`–`0.2.0` — so `npx buildpad outdated` could never detect updates (`1.0.0 >= 0.2.0`). All packages now release in lockstep from `1.1.0` so the upgrade mechanism works for every existing install.

### Patch Changes

- `buildpad --version` now reads the version from `package.json` instead of a hardcoded string, so it can no longer drift from the published version.

## 0.2.0

### Minor Changes

- **`upgrade` command** — safely update installed components to the latest registry version. Per-file behaviour is driven by `--strategy`:

  - `overwrite` — replace file in-place (also the effect of `--yes`)
  - `new-file` — write upstream version as `<file>.new`, leave the original untouched
  - `three-way` — attempt a `diff3` merge; falls back to `.new` on conflict or when the base cannot be fetched offline
  - `prompt` (default TTY) — ask per file: skip / overwrite / write .new

- **`changelog` command** — print the CHANGELOG.md slice for a package or component since the installed version. Accepts either a package name (`@buildpad/ui-interfaces`) or a component name (`input`).

- **`migrate` command** — one-shot migration for v1 `buildpad.json` manifests. Re-fetches and re-transforms each installed component and lib module at its recorded version, computes SHA-256 checksums, and writes them into the v2 `components` / `lib` maps without touching any consumer file. Idempotent.

- **`buildpad.json` schema v2** — the manifest now tracks:

  - `schemaVersion: 2`
  - `components: Record<string, ComponentInstall>` with per-file `sha256` checksums
  - `lib: Record<string, ComponentInstall>` (same structure for lib modules)
  - `packageVersions: Record<string, string>` — one entry per source package

- **Stable origin header** — removed the volatile `@buildpad-date` field from the injected file header. Date-of-installation is now recorded only in `buildpad.json` (`installedAt`). This makes SHA-256 hashes reproducible: two identical installs on different days produce identical checksums.

- **`status` command** — now compares the SHA-256 of every installed file on disk (minus origin header) against the value recorded in `buildpad.json`. Reports `[pristine]` or `[modified]` per file.

- **`outdated` command** — upgraded to per-package semver comparison using the `packages` map in registry v2. Skips components whose files are byte-identical to the registry even when the package version bumped (`lastChangedIn` gating).

- **`add` command** — now records `files[].sha256` (hash of transformed content minus origin header) and updates `packageVersions` on every install.

- **Registry v2 resolver additions** — `fetchSourceAtVersion`, `buildPackageTag`, `buildVersionedSourceUrl`, `CHANGELOG_BASE_URL` for fetching historical source and changelog slices.

### Patch Changes

- `transformer.ts` gains `stripOriginHeader` and `hashTransformed` helpers. Hashing rule: strip header block → normalise CRLF→LF → trim trailing whitespace + single trailing newline → SHA-256.
- `three-way-merge.ts` wraps `node-diff3` with CRLF normalisation and standard git conflict markers (`<<<<<<< HEAD` / `=======` / `>>>>>>> upstream`).
- `checksum.ts` gains `inferSourcePackage` (maps registry path prefix → `@buildpad/*` package name) and `resolvePackageVersion` (per-package version lookup with graceful fallback).
- `validate.ts` now checks that every recorded `files[].sha256` is a valid 64-character hex string and warns when `packageVersions` is missing entries for installed components.

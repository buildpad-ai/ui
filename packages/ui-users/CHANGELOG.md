# @buildpad/ui-users

## 3.13.0

### Patch Changes

- Updated dependencies [62db628]
- Updated dependencies [4769c35]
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
  - @buildpad/ui-interfaces@3.13.0
  - @buildpad/types@3.13.0
  - @buildpad/utils@3.13.0
  - @buildpad/services@3.13.0
  - @buildpad/hooks@3.13.0
  - @buildpad/ui-table@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [edd6248]
- Updated dependencies [3b5c4c1]
  - @buildpad/services@3.12.0
  - @buildpad/ui-interfaces@3.12.0
  - @buildpad/hooks@3.12.0
  - @buildpad/ui-table@3.12.0
  - @buildpad/types@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/hooks@3.11.0
- @buildpad/services@3.11.0
- @buildpad/types@3.11.0
- @buildpad/ui-interfaces@3.11.0
- @buildpad/ui-table@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/hooks@3.10.0
- @buildpad/services@3.10.0
- @buildpad/types@3.10.0
- @buildpad/ui-interfaces@3.10.0
- @buildpad/ui-table@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/hooks@3.9.0
- @buildpad/services@3.9.0
- @buildpad/types@3.9.0
- @buildpad/ui-interfaces@3.9.0
- @buildpad/ui-table@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0
  - @buildpad/hooks@3.8.0
  - @buildpad/ui-interfaces@3.8.0
  - @buildpad/ui-table@3.8.0
  - @buildpad/types@3.8.0

## 3.7.0

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/hooks@3.7.0
  - @buildpad/services@3.7.0
  - @buildpad/ui-table@3.7.0
  - @buildpad/ui-interfaces@3.7.0
  - @buildpad/types@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [4b2e73f]
  - @buildpad/utils@3.6.0
  - @buildpad/hooks@3.6.0
  - @buildpad/services@3.6.0
  - @buildpad/ui-table@3.6.0
  - @buildpad/ui-interfaces@3.6.0
  - @buildpad/types@3.6.0

## 3.5.2

### Patch Changes

- @buildpad/hooks@3.5.2
- @buildpad/services@3.5.2
- @buildpad/types@3.5.2
- @buildpad/ui-interfaces@3.5.2
- @buildpad/ui-table@3.5.2
- @buildpad/utils@3.5.2

## 3.5.1

### Patch Changes

- Updated dependencies [138dd01]
  - @buildpad/types@3.5.1
  - @buildpad/utils@3.5.1
  - @buildpad/services@3.5.1
  - @buildpad/hooks@3.5.1
  - @buildpad/ui-interfaces@3.5.1
  - @buildpad/ui-table@3.5.1

## 3.5.0

### Patch Changes

- Updated dependencies [86f8e3b]
- Updated dependencies [69db27a]
  - @buildpad/ui-interfaces@3.5.0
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
- @buildpad/ui-interfaces@3.4.1
- @buildpad/ui-table@3.4.1
- @buildpad/utils@3.4.1

## 3.4.0

### Patch Changes

- Updated dependencies [7936cdf]
  - @buildpad/utils@3.4.0
  - @buildpad/services@3.4.0
  - @buildpad/ui-interfaces@3.4.0
  - @buildpad/hooks@3.4.0
  - @buildpad/ui-table@3.4.0
  - @buildpad/types@3.4.0

## 3.3.0

### Minor Changes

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

- Updated dependencies [54238ba]
- Updated dependencies [6fbf23e]
- Updated dependencies [0a2ed8a]
  - @buildpad/services@3.3.0
  - @buildpad/ui-table@3.3.0
  - @buildpad/ui-interfaces@3.3.0
  - @buildpad/hooks@3.3.0
  - @buildpad/utils@3.3.0
  - @buildpad/types@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [1fc676e]
  - @buildpad/utils@3.2.0
  - @buildpad/hooks@3.2.0
  - @buildpad/services@3.2.0
  - @buildpad/ui-table@3.2.0
  - @buildpad/ui-interfaces@3.2.0
  - @buildpad/types@3.2.0

## 3.1.0

### Patch Changes

- Updated dependencies [45feba0]
- Updated dependencies [dca3742]
  - @buildpad/types@3.1.0
  - @buildpad/hooks@3.1.0
  - @buildpad/utils@3.1.0
  - @buildpad/ui-interfaces@3.1.0
  - @buildpad/services@3.1.0
  - @buildpad/ui-table@3.1.0

## 3.0.0

### Patch Changes

- Updated dependencies [bf82134]
- Updated dependencies [dbbf3e1]
- Updated dependencies [37df067]
- Updated dependencies [9544e24]
- Updated dependencies [78f5d65]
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
  - @buildpad/hooks@3.0.0
  - @buildpad/utils@3.0.0
  - @buildpad/services@3.0.0
  - @buildpad/types@3.0.0
  - @buildpad/ui-table@3.0.0

## 2.6.0

### Patch Changes

- Updated dependencies [aa26d2b]
  - @buildpad/utils@2.6.0
  - @buildpad/ui-interfaces@2.6.0
  - @buildpad/hooks@2.6.0
  - @buildpad/services@2.6.0
  - @buildpad/ui-table@2.6.0
  - @buildpad/types@2.6.0

## 2.5.0

### Patch Changes

- Updated dependencies [2b7a1fc]
- Updated dependencies [30d02ce]
- Updated dependencies [8b6d4c8]
  - @buildpad/ui-interfaces@2.5.0
  - @buildpad/hooks@2.5.0
  - @buildpad/services@2.5.0
  - @buildpad/types@2.5.0
  - @buildpad/ui-table@2.5.0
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
  - @buildpad/hooks@2.4.0
  - @buildpad/services@2.4.0
  - @buildpad/types@2.4.0
  - @buildpad/ui-table@2.4.0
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
- Updated dependencies [b272d96]
  - @buildpad/utils@2.3.0
  - @buildpad/services@2.3.0
  - @buildpad/hooks@2.3.0
  - @buildpad/ui-interfaces@2.3.0
  - @buildpad/ui-table@2.3.0
  - @buildpad/types@2.3.0

## 2.2.0

### Patch Changes

- Updated dependencies [2b199c9]
  - @buildpad/hooks@2.2.0
  - @buildpad/ui-interfaces@2.2.0
  - @buildpad/ui-table@2.2.0
  - @buildpad/services@2.2.0
  - @buildpad/types@2.2.0

## 2.1.0

### Patch Changes

- @buildpad/ui-interfaces@2.1.0
- @buildpad/hooks@2.1.0
- @buildpad/services@2.1.0
- @buildpad/types@2.1.0
- @buildpad/ui-table@2.1.0

## 2.0.0

### Patch Changes

- @buildpad/hooks@2.0.0
- @buildpad/services@2.0.0
- @buildpad/types@2.0.0
- @buildpad/ui-interfaces@2.0.0
- @buildpad/ui-table@2.0.0

## 1.11.1

### Patch Changes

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

- Updated dependencies [585362e]
- Updated dependencies [6d724ee]
- Updated dependencies [565448a]
- Updated dependencies [b8b5344]
- Updated dependencies [a22729a]
- Updated dependencies [50a4057]
- Updated dependencies [08127f0]
- Updated dependencies [d5c9eee]
- Updated dependencies [577eda9]
- Updated dependencies [c6baa06]
- Updated dependencies [4a53873]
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
- Updated dependencies [944c25c]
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
  - @buildpad/hooks@1.11.1
  - @buildpad/ui-interfaces@1.11.1
  - @buildpad/ui-table@1.11.1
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

- Updated dependencies [4976915]
- Updated dependencies [2e6bee7]
- Updated dependencies [5981327]
  - @buildpad/ui-interfaces@1.10.0
  - @buildpad/types@1.10.0
  - @buildpad/services@1.10.0
  - @buildpad/hooks@1.10.0
  - @buildpad/ui-table@1.10.0

## 1.9.3

### Patch Changes

- @buildpad/ui-interfaces@1.9.3
- @buildpad/hooks@1.9.3
- @buildpad/services@1.9.3
- @buildpad/types@1.9.3

## 1.9.2

### Patch Changes

- Updated dependencies [0a7e18d]
  - @buildpad/ui-interfaces@1.9.2
  - @buildpad/hooks@1.9.2
  - @buildpad/services@1.9.2
  - @buildpad/types@1.9.2

## 1.9.1

### Patch Changes

- Updated dependencies [a453388]
  - @buildpad/ui-interfaces@1.9.1
  - @buildpad/hooks@1.9.1
  - @buildpad/services@1.9.1
  - @buildpad/types@1.9.1

## 1.9.0

### Patch Changes

- Updated dependencies [5bf4320]
  - @buildpad/ui-interfaces@1.9.0
  - @buildpad/hooks@1.9.0
  - @buildpad/services@1.9.0
  - @buildpad/types@1.9.0

## 1.8.1

### Patch Changes

- @buildpad/hooks@1.8.1
- @buildpad/services@1.8.1
- @buildpad/types@1.8.1
- @buildpad/ui-interfaces@1.8.1

## 1.8.0

### Patch Changes

- Updated dependencies [5c1000a]
  - @buildpad/ui-interfaces@1.8.0
  - @buildpad/hooks@1.8.0
  - @buildpad/services@1.8.0
  - @buildpad/types@1.8.0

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

- Updated dependencies [6db435b]
- Updated dependencies [90dc795]
- Updated dependencies [e563c73]
  - @buildpad/ui-interfaces@1.8.0
  - @buildpad/hooks@1.8.0
  - @buildpad/types@1.8.0
  - @buildpad/services@1.8.0

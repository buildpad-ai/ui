# @buildpad/ui-workflows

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

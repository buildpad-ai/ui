# @buildpad/ui-forms

Dynamic Form Builder for Buildpad projects — a **design-time authoring layer**
(`FormBuilder`) plus a **runtime renderer** (`DynamicForm`) on top of the
existing schema-driven form runtime (`CollectionForm` → `VForm`).

Admins visually arrange a collection's fields into ordered sections, set
widths / required / readonly / hidden, and author conditional logic, then save
the result as a reusable, named **form definition**. Definitions are stored as
JSON items in an ordinary, consumer-owned collection and merged onto the live
schema at render time via `buildFieldsFromDefinition` — **the schema is never
mutated**.

## Prerequisite: the definitions collection

Form definitions are persisted as items in a single collection (default
**`fb_definitions`**). It is an ordinary user collection — **not** a
`daas_`-prefixed system collection — and must be created once via the Data Model
editor (or the DDL API) before the builder can save:

| field              | type              | notes                                   |
| ------------------ | ----------------- | --------------------------------------- |
| `id`               | uuid (PK)         | auto                                    |
| `name`             | string            | screen name                             |
| `target_collection`| string            | collection the screen targets           |
| `key`              | string (nullable) | optional screen discriminator           |
| `definition`       | json              | the `FormDefinition` body               |

If the collection is missing, the builder and the forms list render a
`FormsEmptyState` hint describing exactly this, rather than failing silently.
With DaaS **schema rights**, that hint also offers a one-click **Create
collection** action (`CollectionsService.createCollection`) so you never have to
leave the app.

Authoring (arranging existing fields) requires item `create`/`update`/`read` on
the definitions collection plus `read` on the target collection's schema —
**not** admin/DDL rights. Only **provisioning** (creating the definitions or
target collection, or a new real field) needs schema rights; see
[Data storage & searchability](#data-storage--searchability).

## Components

| Export                | Purpose                                                        |
| --------------------- | ------------------------------------------------------------- |
| `FormBuilder`         | Three-pane authoring UI (palette / canvas / settings) + preview |
| `DynamicForm`         | Runtime renderer — loads a definition by id and renders it     |
| `FormPreview`         | Live preview of an in-memory (unsaved) definition             |
| `ConditionsEditor`    | Author `FieldCondition[]` (reuses `FilterPanel` for rules)     |
| `FieldSettingsPanel`  | Width / required / readonly / hidden / note for a field        |
| `FieldPalette`, `BuilderCanvas`, `BuilderSection`, `BuilderFieldRow` | Builder building blocks |
| `AddFieldModal`       | "Add field" flow — provision a real column or an `extras` field |
| `FormsEmptyState`     | Prerequisite-collection hint (+ in-app **Create collection**)  |
| `FormVersionsPanel`   | List of published versions                                     |
| `FormPrintView`       | Read-only print layout of a submission                          |
| `StatePermissionsEditor` | Workflow state × role → view/edit table                     |

## Usage

```tsx
// Build / edit a screen
<FormBuilder targetCollection="issues" onSaved={(def) => router.push(`/forms/${def.id}`)} />
<FormBuilder definitionId={id} />            // edit: target collection comes from the definition

// Render a saved screen as a create/edit form
<DynamicForm definitionId={id} onSuccess={() => router.push('/issues')} />
<DynamicForm definitionId={id} itemId={issueId} />   // edit mode
```

## Conditions

`ConditionsEditor` emits the exact `FieldCondition[]` shape consumed by
`apply-conditions.ts`, so conditions evaluate at runtime without translation.
When multiple conditions match, the **last** matching one wins (DaaS
convention). Rules are built with `FilterPanel`, producing DaaS-compatible
filter JSON (`_eq`, `_neq`, `_in`, `_and`, `_or`, …).

## Data storage & searchability

The form **definition** (the overlay JSON) is config; the form **data** (the
answers users fill in) is what you later search and report on. This module stores
answers as **real, typed DaaS columns by default** — so they are natively
searchable, sortable, aggregatable, relatable, and field-level-permissioned
through the Items API — with a single opt-in **`extras` jsonb** column as the
escape hatch for the rare non-searchable tail. There is **no** opaque `data.json`
blob and **no** EAV value-table.

### Two storage strategies: hybrid vs full

How answers are stored depends on **how the screen's target collection comes to
be** (chosen on the *New screen* page):

- **Use existing collection → hybrid.** Bind to a collection you already have —
  real columns for the fields you provision, plus the single opt-in `extras`
  jsonb tail for the non-searchable remainder.
- **Create new collection → full.** The builder provisions a brand-new collection
  seeded with standard audit **system fields** (`id`, `status`, `sort`,
  `user_created`, `user_updated`, `date_created`, `date_updated`) and **no**
  `extras` column — so every field is a real, searchable column. Needs DaaS
  schema rights.

The builder **derives** the strategy from the live schema: a collection is *full*
iff it has no `extras` column, and the **Add field** flow then offers *Real
column* only (the `extras` opt-in is hidden). Nothing extra is persisted on the
`FormDefinition`.

**Naming convention.** Every collection the builder *creates* — the
`fb_definitions` store and any target collection — is named with a configurable
`fb_` prefix (`CollectionsService.createCollection` applies it via
`normalizeCollectionName`; idempotent, never `daas_`), so builder-owned tables
stand out. Existing collections you bind to are never renamed.

### Storage per field

Every field carries `store: 'column' | 'extras'` (default `'column'`). In the
builder's **Add field** flow (`AddFieldModal`) you pick the storage:

- **Real column** (default, searchable). Provisioned on demand via the DDL API
  (`FieldsService.createField` → `POST /api/fields/{collection}`), mapping your
  type/interface/options to the DaaS `Field` shape. Tick **Index this column**
  (`add_index: true`) for fields you'll filter or sort on. Needs schema rights.
- **Extra** (jsonb, no DDL). The value lives in the target collection's single
  `extras` jsonb column and its descriptor (`type`/`interface`/`label`/`options`)
  is carried inline in the definition. Needs only item write — **but** such
  values are **not** server-searchable, -sortable, or -aggregatable and are not
  individually field-permissioned.

At render time `buildFieldsFromDefinition` synthesizes a `Field` for each
`extras` descriptor and stamps `meta.store`, and `CollectionForm` splits the save
by storage: real columns are written as today; `extras` values are merged into
the one `extras` jsonb column (and flattened back into form values on load).

> **Rule of thumb:** *if you'll ever search/filter/sort/aggregate on it, keep it
> a real column.* Reach for `extras` only for the unbounded or display-only tail
> that never needs querying.

### The searchable query surface (no custom code)

Because real-column answers are ordinary DaaS columns, the **existing Items API
is the search layer** — `ItemsService.readByQuery(...)` already speaks it:

- `filter` — 20+ operators (`_eq`, `_neq`, `_in`, `_contains`, `_between`,
  `_regex`, …) **incl. relational dot-notation** (`filter[parent.type][_eq]=…`)
- `sort` (`-created_at`), `search` (substring across string columns)
- `aggregate` (count/sum/avg/min/max) and `groupBy` for reporting
- `limit`/`offset`/`page` and `meta.total_count` / `meta.filter_count`

`extras` fields are excluded from all of the above (the Items API does not expose
JSON-internal operators) — only coarse `search` / client-side filtering reach
them.

### Modeling a Project → Issue/Case/Request hierarchy

Model hierarchy with **real relations**, not nested blobs, so it stays filterable
via dot-notation:

- An **M2O `parent`** relation (e.g. `issues.project` → `projects`) plus a
  **`type` discriminator** column (e.g. `issue_type` = `bug` | `task` | `story`).
- Pick the screen per `type` with a definition `key` (multiple named screens per
  target collection); the fill page selects the matching screen.
- Query across the hierarchy natively, e.g.
  `filter[project][_eq]=…&filter[issue_type][_eq]=bug`, `sort=-date_created`,
  or `aggregate[count]=*&groupBy[]=issue_type`.

This round delivers the **storage + search foundation** only. Building the
list/table/dashboard UIs over the now-queryable data is a deliberate follow-up
(reuse `@buildpad/ui-table` + the query surface above).

## Published versions, drafts, print view and permission by state

All opt-in: a form that was never published renders from `fb_definitions`
exactly as before.

**Extra collections** (ordinary user collections, create once):

| collection             | fields                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `fb_form_versions`     | `id` uuid, `form` string, `form_key` string, `version` integer, `effective_date` timestamp, `definition` json, `note` text, `date_created`, `user_created` |
| `fb_submission_drafts` | `id` uuid, `form_key` string, `form_version` integer (nullable), `data` json, `user_created`, `date_updated` |

Add `fb_form_key` (string) and `fb_form_version` (integer) to the target
collection to stamp each submission; a stamp is written only when its column
exists (`stampFields` renames them).

- **Publish** (`useFormVersions().publish`, Publish button in `FormBuilder`):
  freezes the draft as version *n+1* with an effective date. Refused with
  `FormPublishRefusedError` when a `store: 'column'` field is missing from the
  collection or its type differs from the previous version's snapshot.
  `extras` fields are never checked.
- **Rendering a version**: `<DynamicForm definitionId={id} version="current" />`
  (latest version whose effective date has passed), `version={3}`, or
  `version="draft"`. Editing an item renders the version the item is stamped with.
- **Drafts**: `enableDrafts` adds "Save draft", which stores the answers
  without validation (one per user and form) and deletes them on submit.
- **Read-only / print**: `<DynamicForm readOnly itemId={id} />` or
  `<FormPrintView definitionId={id} itemId={itemId} />` — same renderer,
  print CSS hides the app chrome.
- **Permission by workflow state**: in the builder, pick the workflow and the
  status column, then fill the state × role table (view / edit). Publishing
  writes one `read` and one `update` rule per policy with
  `{ <status>: { _in: [states] } }` and only the form's fields. On the Engine
  this is one atomic call, `POST /api/permissions/sets/form:<form_key>/apply`,
  that replaces the form's tagged rules and creates the version row in one
  transaction. On a backend without it (404/405) the rules go through
  `/api/permissions` one at a time and the builder warns that the update was
  not atomic (`publish` returns `atomic` and `warnings`). Ids of the rules it
  wrote are kept in `managed_permissions`; only those are ever updated or
  deleted. A policy that already has a hand-written rule on the collection is
  reported as a conflict and left alone, because adding a rule (rules are OR-ed)
  could only widen access.

### Extra field types (form elements)

The palette's **Form elements** group adds kinds that need no DDL (each is an
ordinary field config with a `kind`; a definition without one is unchanged):

| kind          | stored                      | notes |
| ------------- | --------------------------- | ----- |
| `decimal`     | extras JSON (number)        | decimal input |
| `email`       | extras JSON (string)        | `validation` = `_regex` email pattern (`EMAIL_PATTERN`), custom message |
| `phone`       | extras JSON (string)        | `validation` = `_regex` phone pattern (default, E.164 or your own), custom message |
| `repeater`    | extras JSON (list of rows)  | rows of child fields (`extra.options.fields`: string, text, integer, decimal, boolean, date; `required`), rendered by the `repeater` interface |
| `instruction` | nothing                     | display-only text (`presentation-notice`) |
| `divider`     | nothing                     | display-only divider with optional title |

Helpers in `@buildpad/utils`: `createFormElement`, `isDisplayElement`,
`validateRepeaterRows`, `phoneValidationRule(field, pattern?)`,
`emailValidationRule`. Display elements are skipped on save and in
read-only/print views keep their place.

### Editable or read-only by rights

`<DynamicForm itemId={id} access="auto" />` renders an existing submission from
the version it was filled on and decides editability per record and per field
from the Engine's effective-rights endpoint
`GET /api/permissions/me/:collection/:id` (`fetchItemRights`). Only on a backend
without that endpoint (404 without an Engine error code, or 405) is it worked out
in the browser from `/permissions/me` (`rightsFromAccess` — an `update` rule
whose filter matches the item). `resolveItemRights` overrides both.
Non-writable fields are disabled, unreadable fields hidden. The check only narrows:
a filter it cannot evaluate (`$CURRENT_USER`, unknown operator) or a failed lookup
yields read-only. `access="edit"` (default) keeps the old behaviour;
`access="view"` equals `readOnly`.

### File limits

A `file` / `files` / `file-image` field has **File limits** in its settings
(`file_limits: { accept, max_size, max_files }` on the field config). They reach
the interface as `accept`, `maxSize`, `maxFiles`; a file outside them is refused
before upload with a message, and at the max count the add buttons are off.

### Server-side validation errors

A save the Engine refuses with 400 `FIELD_VALIDATION_FAILED` (collections with
`enforce_field_validation: true`) is shown per field: every field in
`extensions.fields` gets its message (`fieldValidationErrors` in
`@buildpad/utils`).

### Standard collections

`ensureFormCollections()` (`@buildpad/services`) creates the missing
`fb_submissions` (standard submission columns + one `extras` JSON column),
`fb_form_versions` and `fb_submission_drafts`, and returns the SQL for the
unique index on `fb_form_versions (form_key, version)`, which the schema API
cannot create.

## Integrations: searchable fields, search, parent/child, API groups, config transport

All optional: a definition without these properties behaves as before. The
Engine side (type-locked and immutable fields, `/api/search/items`,
`/api/form-actions/{service}`, config collections in revisions) needs an Engine
with the SG Enable batch 2 routes.

### Searchable fields (one shared submission collection)

Several forms can share one submission collection. A **searchable field** is set
up once for it: a row in the `fb_searchable_fields` config collection plus a
typed, indexed column on the submission collection, created through the schema
API with field meta `type_locked: true` (the Engine then refuses a type change
with 409 `FIELD_TYPE_LOCKED`). Create the config collection once:

| field        | type    | notes                                                              |
| ------------ | ------- | ------------------------------------------------------------------ |
| `id`         | integer | auto                                                               |
| `key`        | string  | unique, `^[a-z][a-z0-9_]{0,62}$`; also the column name              |
| `label`      | string  |                                                                    |
| `type`       | string  | `string`, `text`, `integer`, `decimal`, `date`, `datetime`, `boolean`, `uuid` |
| `collection` | string  | the shared submission collection                                   |
| `status`     | string  | `active` or `retired`                                              |
| `sort`       | integer | nullable                                                           |

```tsx
import { SearchableFieldsManager, createSearchableField, retireSearchableField } from '@/components/ui/form-builder';

<SearchableFieldsManager collection="fb_submissions" />  // admin screen
await createSearchableField({ key: 'applicant_nric', label: 'Applicant NRIC', type: 'string', collection: 'fb_submissions' });
await retireSearchableField({ key: 'applicant_nric' }); // hidden from the designer; column and values stay
```

`<FormBuilder searchableFields />` adds a **Searchable fields** group to the
palette with the active fields of the target collection. A placed one is bound
to its column by key (`{ field, store: 'column', searchable: key }`, the same key
in every form), so its value is stored in that column only, never in the extras
JSON. Creating a field whose column already exists with another type is refused.

### Search across submission collections

`<SubmissionSearch sources={['fb_submissions', 'fb_appeals']} onOpen={(row) => …} />`
builds conditions on the searchable fields (operators by type), sorts, pages and
calls `POST /api/search/items`. Each source is read with the user's own
permissions: a source they cannot read is named as left out, a field they may
not read is empty. `useSubmissionSearch`, `searchItems`, `buildSearchRequest` and
`buildSearchFilter` are the parts underneath it.

### Parent and child forms

The builder's **Integrations** tab sets a **parent link**: the parent collection,
the many-to-one field holding the link (default `parent`; give it field meta
`immutable: true` so the Engine refuses changing it, 400 `FIELD_IMMUTABLE`) and
the child collections. `<DynamicForm definitionId={id} parentId={parent.id} />`
pre-fills the link on create and shows it read-only.
`<RelatedForms parentId={id} childCollections={['fb_appeals']} onOpen={…} onAddChild={…} />`
lists the children (several child collections go through the search above).

### API integration groups

Also on the **Integrations** tab: a group names a server-side **form action** (a
custom service whose meta has `form_action: true`), the placed fields it may
fill and its button text. In `DynamicForm` the button sends the current answers
to `POST /api/form-actions/{service}`; only returned keys that are fields of the
group are written back (through `CollectionForm`'s new `valuesPatch` prop), and
nothing changes when it fails. Nothing is called automatically, and the
service's credentials stay in its server-side environment.

### Moving the configuration between environments

`markConfigCollections()` sets collection meta `config_collection: true` and
`config_key` on `fb_form_versions` (`["form_key", "version"]`) and
`fb_searchable_fields` (`key`), so the Engine's revision document carries their
rows: a promotion creates missing rows, leaves identical ones and reports a key
whose content differs as a conflict. The searchable columns travel with the
schema part of the revision. `FB_CONFIG_COLLECTIONS` and `configCollectionMeta`
give the same meta for your own scripts.

## Multi-tenancy / scopes

- Data requests reuse the existing `DaaSProvider` header injection, so scoped
  reads/writes are partitioned by `X-Resource-Uri` from the `daas_resource_uri`
  cookie automatically on the default (direct) deployment.
- For a scope-enabled **target** collection, `DynamicForm` passes the active
  scope URI as a create-time default (`scopeField`, default `resource_uri`)
  unless DaaS permission presets already inject it.
- **Definitions** follow a *global-baseline + optional per-tenant-override*
  model: by default `fb_definitions` is non-scope-enabled (one global screen
  for all tenants). If you scope-enable it, `useFormDefinitions.resolveScreen`
  picks the **nearest-ancestor-or-self** definition for the active scope.
- **Proxy caveat:** the shipped Next.js `/api/items` proxy forwards only
  `Authorization` + `Content-Type`. A consumer using proxy mode with
  scope-enabled collections must extend the proxy to forward `X-Resource-Uri`
  (a pre-existing repo limitation, not introduced by this feature).

## Scaffolding

```bash
buildpad add form-builder      # component → components/ui/form-builder
buildpad add forms-routes      # /forms pages (list / new / edit / fill)
```

### Live end-to-end validation

An automated harness exercises the whole storage + searchability foundation
against a real DaaS instance — it provisions throwaway `fb_zz_e2e_*` collections,
creates a real indexed field + an `extras` field, saves a definition, writes an
item, asserts real-column `filter`/`filter_count` returns it while the `extras`
sub-key is **not** server-filterable, provisions a **full**-storage collection
(`strategy:'full'`) and asserts it has the audit system fields, **no** `extras`,
and every field server-filterable, then drops the throwaway collections:

```bash
DAAS_URL="https://<id>.daas4.buildpad.ai" DAAS_TOKEN="<static-token>" \
  pnpm --filter @buildpad/ui-forms test:e2e
```

The token needs DaaS schema rights (provisioning is DDL). Source:
[`scripts/e2e-daas.mts`](./scripts/e2e-daas.mts).

Provisioning (create field/collection) uses the DaaS DDL API. On the default
**direct** deployment the browser calls DaaS directly, so no extra routes are
needed. Consumers running in **proxy** mode get the write proxies from the
`api-routes` module — `POST /api/fields/[collection]`,
`PATCH`/`DELETE /api/fields/[collection]/[field]`, and
`POST`/`DELETE /api/collections[/…]` — which forward auth headers like the other
proxies and require DaaS schema rights.

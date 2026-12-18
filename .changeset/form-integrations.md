---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/hooks": minor
"@buildpad/ui-collections": minor
"@buildpad/ui-forms": minor
"@buildpad/cli": minor
---

Form builder integrations (SG Enable batch 2). All opt-in; existing definitions render as before.

- **Searchable fields** (FB-05/FB-08): `fb_searchable_fields` config rows plus an indexed, `type_locked` column on the shared submission collection (`createSearchableField`, `retireSearchableField`, `useSearchableFields`, `SearchableFieldsManager`); `FormBuilder searchableFields` adds a "Searchable fields" palette group whose fields are stored in their column only.
- **Submission search** (FB-13): `SubmissionSearch` + `useSubmissionSearch` over the Engine's `POST /api/search/items` (filter builder on searchable fields, sort, paging, skipped sources).
- **Parent/child** (FB-10): `parent_link` on a definition (builder "Integrations" tab), `DynamicForm parentId` pre-fills the read-only parent field, `RelatedForms` / `useRelatedForms` list children.
- **API integration groups** (FB-03): `api_groups` on a definition; `DynamicForm` renders a button per group that calls `POST /api/form-actions/{service}` and writes back only the group's fields (`CollectionForm` gains a `valuesPatch` prop).
- **Config transport** (FB-15): `markConfigCollections`, `FB_CONFIG_COLLECTIONS`, `configCollectionMeta` mark `fb_form_versions` / `fb_searchable_fields` as config collections.

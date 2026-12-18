---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/services": minor
"@buildpad/hooks": minor
"@buildpad/ui-interfaces": minor
"@buildpad/ui-collections": minor
"@buildpad/ui-forms": minor
---

Form builder: close the gaps found against the SG Enable requests. Additive; existing forms render and publish as before on a backend without the new Engine endpoints.

- **Effective rights from the Engine (FB-12)**: `DynamicForm access="auto"` asks `GET /api/permissions/me/:collection/:id` per item and per field (`fetchItemRights`). The browser computation from `/permissions/me` (`rightsFromAccess`) is used only when the endpoint is absent (404 without an Engine error code, or 405).
- **Atomic publish (FB-11)**: with permission by state, `useFormVersions().publish` replaces the form's managed permission set `form:<form_key>` and creates the `fb_form_versions` row in one call, `POST /api/permissions/sets/{set_key}/apply`. Without that endpoint it falls back to the per-rule `/api/permissions` calls and returns a `non_atomic_permissions` warning, which the builder shows. `publish` also returns `atomic` and `warnings`.
- **Email and phone (FB-02)**: new `email` form element (`EMAIL_PATTERN`); the phone's pattern is configurable in its settings (default, E.164 preset `E164_PHONE_PATTERN`, or any regular expression), with an error message for both.
- **File limits (FB-04)**: `file_limits` (`accept`, `max_size`, `max_files`) on a file field config, edited in the field settings and passed to the `file` / `files` / `file-image` interfaces as `accept`, `maxSize`, `maxFiles`. `Upload` and `Files` refuse files outside them before upload (`checkFileLimits`).
- **Standard collections (FB-08)**: `ensureFormCollections()` in `@buildpad/services` creates the missing standard submission collection (`fb_submissions`), `fb_form_versions` and `fb_submission_drafts`, and returns the SQL for the unique index on `fb_form_versions (form_key, version)`; the specs are in `@buildpad/utils`.
- **Server-side validation errors (FB-09)**: a save refused with 400 `FIELD_VALIDATION_FAILED` shows each field named in `extensions.fields` next to that field (`fieldValidationErrors`).

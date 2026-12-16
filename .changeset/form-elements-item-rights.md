---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/ui-interfaces": minor
"@buildpad/ui-form": minor
"@buildpad/ui-forms": minor
"@buildpad/cli": minor
---

Form builder: new field types and a submission view that is editable or read-only by the user's rights. Additive; existing `fb_definitions` render as before.

- **Field types** (`kind` on a field config): `decimal`, `phone` (regex validation), `repeater` (repeating group: rows of child fields saved as a list in the extras JSON, new `Repeater` interface), `instruction` and `divider` (display-only, store nothing). Helpers `createFormElement`, `isDisplayElement`, `validateRepeaterRows` in `@buildpad/utils`.
- **Edit by permission**: `DynamicForm access="auto"` shows an existing submission from its version, editable or read-only (per field) according to the user's rights, from the Engine's per-item rights endpoint (`GET /api/permissions/me/:collection/:id`); only on a backend without that endpoint is it worked out in the browser from `/permissions/me` (`rightsFromAccess`). `resolveItemRights` overrides both. Only ever narrows access.

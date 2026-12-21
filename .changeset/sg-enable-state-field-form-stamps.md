---
"@buildpad/types": patch
"@buildpad/utils": patch
"@buildpad/hooks": patch
"@buildpad/ui-workflows": patch
"@buildpad/ui-forms": patch
---

Workflow assignments: the form has a State field picker (the target collection's string fields, `status` by default; "The workflow writes the current state into this field") and sends `state_field` on create and update; the list shows a State field column ("Not set" when empty). `createAssignment` / `updateAssignment` return the answer's `meta.warnings` as `warnings`, and the form shows them after a save. Form builder: "Start from scratch" creates the `fb_` collection with the submission stamp columns `fb_form_key` and `fb_form_version` (`formStampFieldSpecs()`), and saving a form bound to an existing collection adds whichever of them it lacks (`missingFormStampFieldSpecs`). Both columns are left out of the palette.

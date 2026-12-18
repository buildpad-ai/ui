---
"@buildpad/types": patch
"@buildpad/utils": patch
"@buildpad/ui-interfaces": minor
"@buildpad/ui-forms": patch
---

File fields (FB-04): the field-interface mapper now passes `maxSize`/`maxFiles` to the `files` interface (and `maxSize` to `file-image`), so the size limit of `file_limits` is enforced before upload. `file_limits.library` (`all` | `related` | `none`, set in the FormBuilder field settings) controls Add Existing: `related` gives `Files` `libraryScope="related"` (only the user's uploads and files attached to records of the field they can read, no folder browsing), `none` hides Add Existing.

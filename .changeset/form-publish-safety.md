---
"@buildpad/hooks": patch
---

`useFormVersions().publish`: each permission rule it creates is recorded on the draft before the next write, so a failure part way never leaves an unrecorded generated rule; a created rule that returns no id is now an error. The version number is retried on a unique-index conflict (or a duplicate seen after the create). Document a unique index on `fb_form_versions (form_key, version)`.

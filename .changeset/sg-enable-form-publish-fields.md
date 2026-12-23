---
"@buildpad/hooks": patch
"@buildpad/utils": patch
---

`useFormDefinitions` keeps `api_groups` and `parent_link` when it reads a definition, so a publish no longer drops them. Generated state-permission read rules also cover the submission stamp (`fb_form_key`, `fb_form_version`) when the target collection has it (`planStatePermissions({ readFields })`), so a non-admin renders the published version the record was filled on.

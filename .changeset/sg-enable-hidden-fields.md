---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/ui-forms": minor
---

Forms: per-policy `state_hidden_fields` (policy id -> field keys) removes those fields from the generated read rule (and update rule) of that policy, with a "Hidden fields" picker next to "Editable fields". Seeded and admin policies are still skipped.

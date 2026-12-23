---
"@buildpad/ui-interfaces": minor
---

`File`, `FileImage`, `Files` and `WorkflowButton` take an `error` and show it under the field. `VForm` no longer draws its own copy of a field's message, so without this a refused file field was named in the summary but never said why. A custom interface used in a form has to show its `error` prop too.

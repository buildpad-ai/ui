---
"@buildpad/services": minor
"@buildpad/ui-collections": minor
"@buildpad/utils": patch
---

Optimistic locking and history (FB-08). `apiRequest` takes `onResponse`; `ItemsService.readOne`/`updateOne` take `{ onEtag }` and `updateOne` `{ ifMatch }`. `CollectionForm` (and so `DynamicForm`) sends the loaded `ETag` as `If-Match` when the backend gave one; a 409 shows "someone else changed this record" with a reload that keeps the user's edits over the latest row. New `RevisionHistory` component (registry `revision-history`) lists an item's revisions with who/when/action/changed fields.

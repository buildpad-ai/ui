---
"@buildpad/hooks": patch
"@buildpad/ui-forms": patch
"@buildpad/utils": patch
---

Form drafts (FB-06): `useFormSubmissionDrafts().load(formKey, { userId })` filters on the given user id; without one it uses `$CURRENT_USER`, and if the backend refuses that in a query filter (400) it reads `/api/users/me` and filters on the id. Other errors are thrown. `DynamicForm` takes `currentUserId`, shows a draft load error on the form instead of swallowing it, shows a small "Draft saved <time>" indicator, and reports a failed delete of the draft after submit.

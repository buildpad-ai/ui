---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/hooks": minor
"@buildpad/ui-forms": minor
"@buildpad/ui-collections": minor
"@buildpad/cli": minor
---

Form builder: published versions, submission drafts, read-only/print view and permission by workflow state. All opt-in; existing `fb_definitions` render exactly as before.

- **Versions**: `useFormVersions().publish` freezes the draft as an immutable numbered version (with effective date) in `fb_form_versions`; the draft stays editable. Publishing is refused (`FormPublishRefusedError`) when a column-stored field is missing from the collection or changed type since the last version. `DynamicForm` gains `version` (`'current' | 'draft' | n`) and `FormVersionsPanel` lists versions.
- **Drafts + stamping**: `DynamicForm enableDrafts` saves a partly-filled submission without validation (`fb_submission_drafts`, via `useFormSubmissionDrafts`); submissions are stamped with form key and version into `fb_form_key` / `fb_form_version` when those columns exist.
- **Read-only / print**: `DynamicForm readOnly` and `FormPrintView` render a submission from the version it was filled on.
- **Permission by state**: a form can name its workflow and a state × role table (`StatePermissionsEditor`); publishing creates/updates read/update permission rules filtered on the status column via the permissions API. Only rules it made are changed; a hand-written rule is reported as a conflict, never widened.

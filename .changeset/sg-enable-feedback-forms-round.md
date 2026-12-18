---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/hooks": minor
"@buildpad/ui-collections": minor
"@buildpad/ui-forms": minor
"@buildpad/ui-workflows": minor
"@buildpad/cli": minor
---

SG Enable feedback (WFB-F7751F, WFB-21746D, WFB-F99B68, WFB-FD67FE):

- forms-routes: `/forms/[id]/submissions` (the form's responses, filtered on its stamped form key, newest first) and `/forms/[id]/submissions/[itemId]` (CollectionForm + RevisionHistory); "Submissions" on the form list and the edit page. `buildSubmissionListConfig` in form-builder. `CollectionList` takes `defaultSort`.
- workflows-routes: the workflow page links to its instances (`/workflow-instances?workflow=<id>`, `WorkflowInstancesManager workflowId`, Engine `workflow_id`) and to the submissions of each assigned collection.
- API integration group: plain "Service to call" label/help/empty state; the picker shows each service's readable name and description with the key below (`fetchFormActionServiceOptions`, `useFormActionServices().options`).
- StatePermissionsEditor: reads the target collection's workflow assignment, pre-selects its workflow, warns on a mismatch (with "Use <workflow>"), offers "Create workflow assignment" when there is none; plain records/assignee help; state and team columns are pickers of real columns with plain labels, team pickers only for "My team"; a state column that is not a column of the collection is an error and blocks saving.
- Submissions list: the title field first, then state, "Submitted" (local date-time; `date_created` / `created_at` / `submitted_at`), "Submitted by" (user name, not the id), the next form fields and the id last; newest first by the submitted date. `CollectionList` takes `fieldLabels`.

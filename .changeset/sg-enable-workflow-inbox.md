---
"@buildpad/ui-workflows": minor
"@buildpad/utils": patch
---

`WorkflowInbox` opt-in extras (WF-07, WF-08): `fields` / `fieldLabels` add record columns (the Engine's `item`); `showFilters` adds state / workflow / collection filters, and `state` / `workflowId` / `collection` fix them; `enableBulkReassign` adds row selection and a Reassign dialog that assigns the selected rows one by one, or every live instance matching the filters through the Engine's bulk reassign (`POST /api/workflow-instances/reassign`), with a user picker for the new assignee. Without the props the inbox is unchanged.

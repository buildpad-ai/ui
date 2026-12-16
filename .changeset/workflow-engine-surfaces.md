---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/hooks": minor
"@buildpad/ui-workflows": minor
"@buildpad/ui-cron": minor
"@buildpad/ui-interfaces": minor
"@buildpad/ui-collections": minor
"@buildpad/cli": minor
---

Upstream the Engine workflow and cron surfaces first built in a Studio copy, so `buildpad add --overwrite` keeps them. All additive; nothing changes for a DaaS backend or for a workflow that does not use them.

- **Workflows (Engine only)**: published versions and the Publish dialog (`WorkflowVersionsCard`, `WorkflowPublishModal`), per-state timers and owning role (`WorkflowTimingCard`, `WorkflowStateEngineFields`), the instance's commands, assignee and timers (`WorkflowInstanceCommandsCard`, `WorkflowInstanceAssigneeCard`, `WorkflowInstanceTimersCard`), `WorkflowInbox` and `WorkflowCalendarsManager`; remark on a command. The Assign picker lists members of the owning role only, searched on the server. New `useWorkflowCalendars` hook, inbox/claim/release/assign/versions methods on `useWorkflowInstances` / `useWorkflowDefinitions`, types in `@buildpad/types`, helpers in `@buildpad/utils` (`workflow-engine`) and the `workflowsEngine` i18n namespace.
- **Cron**: `CronManagedBadge`; a system-managed job (`managed_by`) offers only Run Now and clone.
- **SystemToken**: opt-in `kindChoice` / `SystemTokenKindProvider` (Data API or MCP token) and the `systemTokenKind` helpers.
- **CollectionForm**: optional `transformChanges` to shape the fields a save writes.

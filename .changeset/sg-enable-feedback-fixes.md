---
"@buildpad/utils": patch
"@buildpad/ui-forms": patch
"@buildpad/ui-workflows": patch
---

A workflow state can be saved without an SLA: clearing "Due after" clears its reminders. The state permissions picker is labelled "Policies", hides platform/admin policies behind "Show all policies", explains the records scopes and warns when "Own records only" is used without a user_created field. Owner role and scope field get plain descriptions.

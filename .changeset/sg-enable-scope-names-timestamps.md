---
"@buildpad/utils": patch
"@buildpad/ui-interfaces": patch
"@buildpad/ui-workflows": patch
---

Timestamp fields (`timestamp with time zone`, no interface) show date and local time instead of a mis-parsed time only; the DateTime interface parses zoned ISO values as instants. The workflow instance assignment card shows the owning scope as a path of scope names (raw URI as tooltip).

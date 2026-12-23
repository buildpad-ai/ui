---
"@buildpad/ui-interfaces": patch
---

Raise axios to 1.21 or later (GHSA-6746-99mh-37fc, an uncaught exception in fetch signal cleanup), used by the autocomplete input. A project that installed `autocomplete-api` should update its own `axios` too.

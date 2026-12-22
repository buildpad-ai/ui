---
"@buildpad/cli": patch
---

Installed `lib/buildpad/utils` and `lib/buildpad/services` barrels now export what the shipped form and workflow components import from them (format rules, file limits, field validation errors, form collection specs, Engine workflow helpers, `ApiRequestError`). The workflow-engine re-export is explicit instead of `export *`.

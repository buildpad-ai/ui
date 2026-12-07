---
"@buildpad/cli": patch
"@buildpad/services": minor
---

The content module (`/content/*`) works on Engine projects. It installs at `app/[lang]/content/`, outside the `(authenticated)` route group, so it never got a `DaaSProvider`: every call went to the Engine with no token and failed with `401 - No token provided.`, and the collection sidebar stayed empty (BP-E6380E). The `content-routes` layout now mounts `DaaSProviderWrapper` itself, and reuses a provider a parent layout already mounts, so a project that moved the folder under `(authenticated)/` does not get two. Install paths are unchanged. Run `buildpad upgrade` (or `buildpad add content-routes --overwrite`) to take the new layout.

`apiRequest` names the cause when a request made with no `DaaSProvider` mounted gets a 401: it logs one `console.error` saying the page is probably outside the authenticated layout, and sets the new `ApiRequestError.hint` field. The error message is unchanged.

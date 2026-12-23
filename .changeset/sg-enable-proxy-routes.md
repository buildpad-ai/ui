---
"@buildpad/cli": patch
---

api-routes / api-routes-engine: the item route and `forwardToEngine` pass `If-Match` on and the backend's `ETag` back (a stale update gets the 409); the collection route gains PATCH (collection meta, used by `markConfigCollections`); the Engine catch-all keeps `:` raw in a path segment so `form:<key>` set keys reach the Engine unencoded.

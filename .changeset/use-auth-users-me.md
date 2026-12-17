---
"@buildpad/hooks": patch
---

`useAuth` calls `<url>/api/users/me` (it stripped `/api`, so a same-origin Engine app hit the page route and got a 404, leaving `currentUserId` null).

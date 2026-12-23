# @buildpad/ui-comments

## 3.13.0

### Patch Changes

- Updated dependencies [4bf0e5b]
- Updated dependencies [d533605]
- Updated dependencies [ce7e5dd]
- Updated dependencies [4fa068e]
- Updated dependencies [8f75b09]
- Updated dependencies [0f2de67]
- Updated dependencies [4f6f1f1]
- Updated dependencies [218c25e]
- Updated dependencies [a640b46]
- Updated dependencies [67b27fc]
- Updated dependencies [f553907]
- Updated dependencies [bced3c8]
- Updated dependencies [abdf220]
- Updated dependencies [3f4bb15]
- Updated dependencies [8462dce]
- Updated dependencies [1010c29]
- Updated dependencies [30d34eb]
  - @buildpad/utils@3.13.0
  - @buildpad/services@3.13.0

## 3.12.0

### Patch Changes

- Updated dependencies [edd6248]
  - @buildpad/services@3.12.0
  - @buildpad/utils@3.12.0

## 3.11.0

### Patch Changes

- @buildpad/services@3.11.0
- @buildpad/utils@3.11.0

## 3.10.0

### Patch Changes

- @buildpad/services@3.10.0
- @buildpad/utils@3.10.0

## 3.9.0

### Patch Changes

- @buildpad/services@3.9.0
- @buildpad/utils@3.9.0

## 3.8.0

### Patch Changes

- 2621772: New `@buildpad/ui-notifications` package (registry component `notifications`): one notification bell and inbox for every Buildpad app, with an unread badge, a filtered inbox and a detail pane to reply and act, behind a small adapter. `@buildpad/utils` gains the notifications i18n strings, `@buildpad/ui-comments`' comment mail service can also create in-app notifications (off by default), and the CLI maps `@buildpad/ui-notifications` imports to `components/ui/notifications`.
- Updated dependencies [60b6390]
- Updated dependencies [2621772]
  - @buildpad/services@3.8.0
  - @buildpad/utils@3.8.0

## 3.7.0

### Minor Changes

- d67b55a: New Comments module (`@buildpad/ui-comments`, CLI target `comments`; recipe at /comments): comments for any record. `CommentsKit` shows threads with replies at any depth (the indent shrinks per level), a comment box with bold, italic, underline, bullets and an emoji picker (Ctrl/Cmd+Enter sends, Esc cancels, Enter continues a list), @mentions, and one-click emoji reactions from a fixed list of twelve, with counts, names in the tooltip and optimistic updates that roll back on a failure. Posting, replying and reacting never blank the list: it stays on screen and is replaced quietly. Comment text is rendered as React nodes only, so a comment cannot inject markup. Keyboard and screen readers: the emoji and reaction pickers take focus when opened from the keyboard and give it back on Esc; focus returns to the control that opened the editor, a reply box or the delete confirmation when it closes; loading, uploads, refused pictures, copied links and the picture viewer's paging are announced; and the title is a heading (`headingLevel`, default 2) that names the section.

  The kit talks to its data through a `CommentsAdapter`. `itemsAdapter` is the default: it reads a whole thread in two requests (the top-level comments, then every reply by `root`, with the reactions nested), writes through the app's `/api/items/...` routes under the signed-in user's own permissions, and uses the column names of the `add-comments` skill (`parent`, `root`, `author`, `body`, `photos`, `created_at`; reactions with `emoji`, `reacted_by`, `target_comment`), all overridable. The skill's create hook stamps the author, the thread root and the access. Comments are immutable unless the adapter offers `edit`, `remove` or `resolve`; without `react` the chips are read-only; a viewer who may not comment sees the list and the chips only.

  Strings come from the new `comments` namespace of the shared dictionary (English and Bahasa Indonesia); overrides via `BuildpadI18nProvider` or the component's `translations` prop. The CLI gains a `collaboration` category. @mentions: typing `@` searches people after a short pause (`/api/users`, or your own function), arrow keys and Enter or Tab choose, Esc closes the list; a mention is stored in the text as `@[Name](user:<uuid>)` (the add-comments skill's format), shown as a chip, and your own stands out. At most ten people per comment. The create hook decides who may be mentioned. Pictures: a picture button and paste from the clipboard (a screenshot works), PNG, JPEG, GIF or WebP up to 10 MB and at most 20 per comment (SVG is refused), uploaded to `POST /api/files` and stored as file ids in `photos`, shown as thumbnails that open a viewer with previous, next and arrow keys; a picture alone is a valid comment, and Send waits while one is uploading. `itemsAdapter({ images: true })` turns it on. Notification emails ship as DaaS code in the package's `schema/` folder, not as browser code: a custom service (`comment_mail`) and two create hooks that email the people mentioned in a new comment and the author of the comment that was answered (never the author themself, never twice for one comment, skipping inactive people and addresses that cannot receive mail, every value HTML-escaped, never affecting the comment, sending nothing until `CONFIG` says who may be emailed, and keeping the commenter's address out of Reply-To unless `replyToAuthor` is set). They are pasted into a DaaS (`schema/README.md` has the steps) and were tested in a sandbox built like the DaaS's, not against a real DaaS or mail server. Not in this version: an unread marker, a Mentioned page, and a log of sent emails.

### Patch Changes

- Updated dependencies [d67b55a]
  - @buildpad/utils@3.7.0
  - @buildpad/services@3.7.0

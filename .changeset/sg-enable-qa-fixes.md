---
"@buildpad/types": minor
"@buildpad/utils": minor
"@buildpad/hooks": minor
"@buildpad/ui-forms": minor
"@buildpad/ui-workflows": minor
---

SG Enable QA fixes for state permissions and workflow screens.

- Forms: per-policy "Editable fields" (`state_editable_fields` on the form definition, policy id -> field keys) narrows the fields of the generated update rules; absent means every form field. Read rules are unchanged.
- Forms: admin-access and seeded policies never get generated state rules; their columns read "Not applicable" and a notice names them when a saved table includes them.
- Forms: saved cells for states no longer in the workflow are listed with a Remove action instead of being hidden.
- Workflows/forms: one date-time format (`formatLocalDateTime`) in the viewer's time zone with a zone hint on every workflow and form screen.
- Workflows: parallel and opposite diagram edges bend apart so their labels do not overlap; edges are keyed by exact command names (case kept).
- Workflows: keys such as `send_to_review` read as "Send to review" on read-only screens (`humanizeWorkflowKey`), an unreadable owning role shows "Owning team" instead of its id, and calendar pickers show calendar names.

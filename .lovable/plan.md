# Slack-style live text editor

## Mockup

**Layout mockup — not a screenshot of a working editor.** Keep the app’s existing dark colours, compact icons and coral send button.

```text
Discussion
┌─────────────────────────────────────────────────────┐
│ B  I  S̶  highlight │ link │ 1.  •  quote │ <>  code  │
├─────────────────────────────────────────────────────┤
│ @Reg  Please review the checkout changes.            │
│                                                     │
│ 1. Validate the payment error message                │
│ 2. Check the mobile layout                           │
│ 3. |                                                │
│                                                     │
│ • Keep the existing retry behaviour                  │
│ • Focus on the expired-card state                    │
│                                                     │
│ Use retryPayment() for the retry action.             │
├─────────────────────────────────────────────────────┤
│ attachment                                  Send ➤  │
└─────────────────────────────────────────────────────┘
```

**How the editable text will actually look:** the wireframe above shows placement; the example below shows live formatting, rather than visible Markdown markers.

**@Reg** Please review the **checkout changes**.

1. Validate the **payment error message**
2. Check the *mobile layout*
3. Continue typing here…

- Keep the existing retry behaviour
- Focus on the **expired-card state** — this phrase can also have a highlighted background.

Use `retryPayment()` for the retry action.

Mentions appear as coloured chips, inline code as code pills, and highlighted text uses the existing highlight colour. The caret remains directly in this formatted text: there is no separate preview panel.

**Acceptance Criteria** uses the same toolbar and live editor, with the existing larger writing area and **Cancel / Save** controls underneath instead of attachment/send controls. The copy button stays in the saved criteria box.

## What changes

- Replace the plain text writing areas in Acceptance Criteria and all Discussion composers: new messages, replies and edits.
- Render bold, italic, strikethrough, highlights, links, lists, quotes and code directly while typing. Toolbar buttons reflect the formatting at the caret or selection.
- Keep keyboard formatting shortcuts and support typed Markdown shortcuts, such as `**bold**`, `*italic*`, and `1. ` or `- ` at the beginning of a line.
- Keep Discussion writing areas tall and auto-growing; retain at least the existing 320px Acceptance Criteria writing area. Keep controls usable on narrow screens.

## Enter and lists

| Context | Enter | Shift+Enter |
|---|---|---|
| Discussion, ordinary text | Submit using the existing send/save action | New line |
| Discussion, numbered list | Submit | Next numbered item |
| Discussion, bullet list | Submit | Next bullet |
| Empty Discussion list item | Submit if permitted | Exit the list into ordinary text |
| Acceptance Criteria | New paragraph or next list item; never save automatically | New line, or next list item when in a list |

- Preserve numbering and nesting when splitting an item at the caret; retain the text after the caret in the new item.
- Preserve mention selection priority: when suggestions are open, Enter picks the highlighted person rather than submitting.
- Do not send while an input-method composition is active or attachments are still uploading.
- Keep code-block newlines inside the code block on Shift+Enter; do not turn them into list items.

## Implementation

### Technical approach

1. Introduce one shared React rich-text editor using **Tiptap / ProseMirror**, rather than hand-writing cursor and selection behaviour with `contenteditable`. Neither is listed in the current project dependencies, so this requires frontend package additions.
2. Use a Markdown parser/serializer adapter with explicit round-trip support for the app’s existing formats: GFM lists, fenced code, `==highlight==`, and `@[Name](mention:id)` tokens. Add custom highlight and mention handling where the standard adapter is insufficient.
3. Keep a structured document only while editing; serialize to Markdown for the existing save and submit callbacks. Existing saved text must load into the editor without a data migration. Preserve unsupported Markdown content instead of silently dropping it; use a source-edit fallback where necessary.
4. Adapt the existing toolbar to editor commands and active states. Implement the agreed Enter/Shift+Enter behaviour explicitly rather than relying on the editor’s default list shortcuts.
5. Reuse existing mention candidates, attachment uploads, attachment chips, validation, permissions and send/save callbacks. Replace textarea-specific mention insertion with editor selection-based insertion while preserving stored mention IDs.
6. Match editing styles to the existing saved Markdown renderers, including highlight and line-break behaviour, without allowing raw HTML or unsafe links.

**No Supabase changes, data migration or live ticket edits are needed for this work.** Existing write actions run only when a colleague sends or saves their text normally.

## Checks before completion

- Test Enter submission, Shift+Enter newlines, numbered and bullet continuation, empty-item list exit, caret splitting and mention priority.
- Test formatting commands, shortcuts, undo/redo, Markdown paste and saved-content round trips, including highlights, mentions, nested lists and code.
- Check attachments, disabled/sending states and editing an existing message without losing content.
- Check Acceptance Criteria does not save on Enter and retains its saved-text copy action.
- Verify desktop and narrow-screen layout, caret stability and live formatting in the actual editors. Use non-mutating drafts; do not change live tickets for verification without specific authorization.

## Scope

This is a shared editor replacement, not a full Slack clone: no new fonts, alignment controls, underline storage format, messaging features or permission changes.
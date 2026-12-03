# Markdown formatting and larger writing areas

## Editor improvements
- Add the proposed compact formatting bar to Acceptance Criteria and all Discussion composers, including new comments, replies, and comment editing.
- Increase the Discussion writing area: start the main composer at about five lines and compact reply/edit composers at about four lines, then grow with the content up to a sensible maximum before scrolling.
- Increase the Acceptance Criteria editor modestly from its current 280px minimum so the formatting bar does not leave the writing area feeling cramped.
- Preserve the existing attachment, mention, submit, cancel, and preview behaviour.

## Formatting controls
- Bold, italic, strikethrough, highlight, link, numbered list, bulleted list, quote, inline code, and code block.
- Apply formatting to the selected text; with no selection, insert a useful starting snippet that is ready to replace.
- Support keyboard shortcuts for the formatting actions, smart continuation of numbered and bulleted lists on Enter, and exiting a list from an empty item.
- Continue storing ordinary Markdown, with highlighted text rendered consistently in Acceptance Criteria and Discussion messages.

## Technical details
- Build shared Markdown selection/formatting helpers and a reusable toolbar around the existing textareas rather than introducing a separate rich-text storage format.
- Reuse the shared composer so size and formatting changes apply consistently to Discussion comments, replies, and edits.
- Keep this frontend-only: no Supabase schema, functions, policies, or live-data changes.

## Verification
- Test selection wrapping, placeholder insertion, shortcuts, list continuation, and Markdown rendering.
- Check the larger main, reply, edit, and Acceptance Criteria writing areas in the preview, including long content and the formatting bar at narrow widths.

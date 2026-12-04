# Sort tickets by mention date from the Mentions header

## What you will get

- The **Mentions** column header becomes clickable, with the same sort arrow as ID, Title or Created.
- Tickets are ordered by the **latest mention of the people selected in Filter → Mentions**:
  - Filter set to **Me**: ordered by when you were last mentioned.
  - Several people selected: ordered by the most recent mention of any of them.
  - Nobody selected in the Mentions filter: ordered by the most recent mention of anyone.
- First click shows the **newest mention first**, second click the oldest first, third click returns to the normal order.
- Tickets with no matching mention always sit at the bottom, in either direction.
- Hovering a mention avatar also shows when that person was last mentioned.

```text
☐  ID        Title                   Assignees   Mentions ▼
─────────────────────────────────────────────────────────────
☐  APP-003   Review account settings  (CL)        ◉CL            today 14:02
☐  APP-001   Update checkout          (RG) (GI)   ◉CL (RG) +2    2 Dec
☐  APP-002   Fix password reset       (GI)        (RG) (GI)      28 Nov
☐  APP-004   Add export option        (RG)        —
```
(The dates on the right only illustrate the order; no new column is added.)

## What stays the same

- The Mentions filter, the coral ring, "+N" and opening the Discussion tab on click.
- Like every other header sort today, the order applies to the tickets shown on the current page (and inside each group when grouped).

## Database change (needs your approval before it is applied)

One small change, to the ticket list only:

- The ticket list will also return, per ticket, **when each mentioned person was last mentioned**. Today it returns only who was mentioned.
- No new tables, no changes to comments, mentions, tickets, permissions or who can see what. No data is modified.
- Archive and restore need no change.

I will show the exact change and ask for a yes before applying it.

## Technical details

- Migration: `CREATE OR REPLACE FUNCTION public.list_project_tickets` with the same signature, adding a `mention_last_at` object (`{ user_id: max(created_at) }`) beside `mention_ids`, from the existing `ticket_mentions` aggregation (already indexed by `ticket_id`). No sort parameter is added because header sorting is done in the browser (`useTicketsSort`); the server sort stays `position`.
- `TicketRow` gains `mention_last_at?: Record<string, string>`; `fetchTicketById` embeds `ticket_mentions(user_id, created_at)` so live row patches keep the dates.
- `columns.ts`: `SORTABLE.mentions = true`. `useTicketsSort` receives the selected `mentionIds`, computes the latest date over those people (or everyone when none selected), starts in descending order for this column, and keeps tickets without a date last in both directions.
- Pure helper `latestMentionAt(row, selectedIds)` in `src/features/mentions/mentionUtils.ts` with tests: Me only, several people, no filter, no mentions last in both directions.
- `TicketsList` passes the active mention filter to the sort hook from Tickets and Feedback.
- Mock data returns `mention_last_at` from the comment fixtures so the preview check works.
- Check in the preview: header click order with and without the Mentions filter; time the list query on the largest project after the change.

## Optional ideas

- Sort across all pages rather than the current page (would mean moving header sorting to the database for every column).

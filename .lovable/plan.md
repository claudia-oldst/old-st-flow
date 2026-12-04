# Ticket activity log in Discussion

## What you get

Each ticket's Discussion shows what happened to the ticket alongside the messages, in one feed in time order. There is no switch or filter: everyone always sees everything.

```text
Discussion  12
------------------------------------------------------------------------
 o  Claudia converted FB-14 to Bug APP-042                     Mon 09:12
 o  Claudia added label  (•) Backend                           Mon 09:13
(RG) Reg                                                       Mon 10:02
     Can you check the console error on Safari?
 o  Gino changed FE status  To do -> In progress               Mon 10:40
    Overall status  Backlog -> In progress
 o  Gino logged bug  APP-042:01 — Button fails on Safari       Mon 11:05
     (GI) Gino  (reply)                                        Mon 11:20
          Reproduced, fixing the endpoint now
------------------------------------------------------------------------
[ Write a comment…                                                     ]
```

- Activity lines are small, single-line and greyed, so messages stay the focus.
- The number beside Discussion keeps counting messages only.
- Activity lines cannot be edited, deleted or replied to, and never send Slack messages.
- Works on Tickets and Feedback.

## How the feed is ordered

- A message sits at the time it was first posted, and its replies stay tucked underneath it, oldest first, exactly as today. A late reply does not move the thread.
- Activity lines sit between threads at the time they happened; they never appear inside a thread's replies.
- In the mockup, Gino's 11:20 reply stays under Reg's 10:02 message, while the 10:40 and 11:05 activity lines follow the thread.
- Opening Discussion still jumps to the bottom, where the newest message or activity is.

## What gets recorded

| Event | Shown as |
|---|---|
| Overall status changed | who, from, to (marked "automatic" when it followed an FE/BE change) |
| FE or BE status changed | who, which side, from, to |
| Label added or removed | who, label name and colour as it was at the time |
| Feedback converted | who, old FB number, new ticket number and type |
| Bug logged on this ticket | who, link to the bug (click opens it) |

A status change that moves FE/BE and the overall status in one save shows as one entry, as in the mockup. Changes made by the system rather than a person (for example the intake) show as "System".

## What I checked

- There is no activity record today: no such table exists, and status, label and conversion changes leave no trail. Past status changes and conversions therefore cannot be recreated; the log starts on the day it goes live.
- 22 labels are on tickets now, each with who added it and when, so those can be filled in as "label added" entries.
- 86 "Bug ticket logged" messages exist. None has a reply, an attachment or an edit, so they can be moved to activity entries without losing anything.
- Those messages are posted by the app from two places only (quick add and the add-tickets dialog). Bugs created by converting Feedback, by the intake or by CSV import post nothing today; recording at the database covers all of them.
- The intake's first report on a bug ticket (diagnostics, screenshots, recording) stays a normal message.
- Earlier you asked to keep audit logs on hold. This plan treats your request as lifting that for ticket activity only; nothing else from that idea is included.

## Build order

1. Database change (shown to you in plain words for approval before anything is applied).
2. Discussion: one merged feed, activity lines, live refresh.
3. Stop posting the "Bug ticket logged" message from the app; the database records it instead.
4. Backup, restore and purge updated so activity survives archiving, and restoring creates no new entries.
5. Sample data and tests; check in the preview at desktop and narrow width.
6. Separate approval: fill in the 22 existing labels, and move the 86 old bug messages into activity (this removes those 86 messages from Discussion and adds matching activity entries with the same person and time).

## Technical details

Database (one migration, approval required)
- `ticket_activities`: `id`, `ticket_id` (FK tickets, cascade), `actor_id` (FK team_members, nullable, set null), `kind` text (`status_changed`, `label_added`, `label_removed`, `feedback_converted`, `bug_logged`), `details` jsonb (names/colours/ids snapshotted so entries read correctly after a status or label is renamed or deleted), `created_at`. Index `(ticket_id, created_at)`.
- Grants: SELECT to `authenticated`, ALL to `service_role`, nothing to `anon`. RLS: one SELECT policy via `current_can_access_ticket(ticket_id)`; no insert/update/delete policies, so rows are written only by triggers and are immutable.
- Triggers, all SECURITY DEFINER with fixed `search_path`, EXECUTE revoked from clients, actor from `current_team_member_id()`:
  - `tickets` AFTER UPDATE without a column list, with a `WHEN` on `status_id`, `fe_status`, `be_status`, `ticket_type` being distinct. Needed because the overall status is set by the BEFORE trigger `derive_project_status`, which a column-specific trigger would miss. Emits `status_changed` (one row per save) and `feedback_converted`.
  - `tickets` AFTER INSERT, and UPDATE into Bug with a parent: `bug_logged` on the parent.
  - `ticket_labels` AFTER INSERT/DELETE: `label_added` / `label_removed`, skipped when the ticket itself is being deleted.
  - All skip when `app.allow_unarchive` is set.
- Add to the realtime publication; INSERT only, filtered by `ticket_id`.
- `get_project_archive_payload`, `rehydrate_project` (explicit column list, `COALESCE` to empty for older archives), `purge_project_children`, and `rehydrate-project/helpers.ts` (`actor_id` in member remapping). Round-trip a new payload and one without the field.
- No change to `list_project_tickets`, `tickets.updated_at`, GitHub sync or Slack triggers.

Frontend
- `src/features/activity/`: `useTicketActivity` (query + `useRealtimeInvalidate`), `ActivityItem`, `mergeTimeline` (pure: top-level threads keyed by the parent comment's `created_at`, activities by their own `created_at`; replies stay under their thread).
- `TicketComments.tsx`: merged render, count stays comments-only; no filter control.
- Remove `postBugLinkComment` and its two callers (`QuickAddRow.tsx`, `add-dialog/useDraftRows.ts`).
- Mock client fixture for `ticket_activities`.
- Tests: `mergeTimeline` ordering (late reply does not move a thread), activity line text per kind, archive helper remap.
- `AGENTS.md`: activity is trigger-written, never by the app; new event kinds go through the trigger and `ActivityItem`.

Data step (own approval)
- Insert `label_added` from existing `ticket_labels` (`created_by`, `created_at`).
- Insert `bug_logged` from comments starting "🐞 Bug ticket logged", keeping `user_id` and `created_at`, then delete those 86 comments; counts verified before and after.

## Optional ideas

- Also record assignee, estimate, epic and title changes.
- A project-wide activity page.

# Database change for the activity log

Nothing has been changed yet. This is what would be added if you approve.

## What gets added

- **A new activity list** (`ticket_activities`). Each entry holds: the ticket, who did it, what kind of event it was, the details (for example the old and new status, or the label's name and colour at the time) and when.
- **Three automatic rules** that write to that list by themselves:
  - on tickets — when the overall, FE or BE status changes, when Feedback is converted, and when a ticket is created under (or moved under) a parent;
  - on ticket labels — when a label is added to or removed from a ticket.
- **Live refresh**, so Discussion updates without reloading.
- **Backup, restore and purge** learn about the new list, so activity survives archiving. Restoring a project brings back its old entries and creates no new ones. Older backups without activity restore exactly as before.

## Who can see or change it

- Any signed-in colleague who can see a ticket can read its activity.
- Nobody can add, edit or delete entries — not from the app, not PM/BAs. Only the automatic rules write them.
- No access for anyone who isn't signed in, and nothing is exposed to the client portal.

## What stays untouched

- No existing ticket, comment, label, estimate or time log is changed.
- No Slack messages and no GitHub updates come from activity entries.
- The ticket list is not affected, so it won't load any slower.

## Small decisions I made

- Assigning the first person to a side sets it to "To-do" behind the scenes. That is not shown as a status change, to keep the feed quiet.
- Deleting a label in Admin does not write a "removed" line on every ticket that had it; earlier "added" lines keep the label's name and colour.
- Any ticket logged under a parent is recorded on the parent (bugs and feedback alike), wherever it was created — quick add, the add dialog, Feedback conversion, the intake or CSV import.

## Not part of this approval

- The log starts from the moment this is applied. Filling in the 22 labels already on tickets and moving the 86 old "Bug ticket logged" messages into activity is a separate step I'll ask about afterwards.

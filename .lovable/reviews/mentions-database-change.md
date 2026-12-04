# Mentions: database change for your approval

The Mentions column and filter are built in the app. To fill them with real data, the database needs the changes below. Nothing has been changed yet.

## What would be added

- **A new list called `ticket_mentions`** — one line per person mentioned in a comment (which ticket, which person, which comment). It holds no comment text.
- **An automatic rule on comments** — whenever a comment is posted or edited, the list is updated to match the `@mentions` in it. Deleting a comment, a ticket or a team member removes its lines automatically.
- **A one-off fill** — the 357 existing comments that contain mentions (out of 4,056) are read once so past mentions show up straight away. Comments themselves are not altered.
- **The ticket list** — each ticket row gains the list of mentioned people, and the list accepts a new "mentioned" filter. Everything else it returns stays the same.
- **Live updates** — the new list is added to live updates so the column refreshes when someone is mentioned.

## Who can see or change it

- Signed-in colleagues can **view** mentions for tickets they can already open — the same rule as labels and comments.
- **Nobody can add, edit or delete** lines directly; only the automatic rule does.
- Clients and anyone not signed in get no access.

## What stays untouched

- Comments, tickets, estimates, time logs and Slack notifications — no Slack messages are sent by this change.
- Archive and restore: mentions are rebuilt automatically from the restored comments, so archives need no change and older archives restore correctly.

## Speed

Filtering uses an index lookup rather than reading comment text, and each page of 200 tickets only looks up its own mentions. I will measure the ticket list on a large project after the change and report the result.

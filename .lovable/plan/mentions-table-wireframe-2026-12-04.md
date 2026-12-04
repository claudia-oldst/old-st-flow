# Mentions — table wireframe

Proposed layout using example tickets and people. Other columns remain available; this is a simplified view.

```text
Tickets                           Search…    Filter (1)    Columns

☐  ID        Title                   Status        Assignees   Mentions
──────────────────────────────────────────────────────────────────────
☐  APP-001   Update checkout          ● In progress  (RG) (GI)   ◉CL (RG) +2
☐  APP-002   Fix password reset       ● To do        (GI)        (RG) (GI)
☐  APP-003   Review account settings  ● In review    (CL)        ◉CL
☐  APP-004   Add export option        ● To do        (RG)        —
```

- Circles represent profile photos, with initials when no photo is available.
- **◉CL** represents your avatar with a **coral ring**. Yours always comes first when you were mentioned.
- Other mentioned people follow without the coral ring. Each person appears once per ticket, even after several mentions.
- Show up to three avatars, then **+N** for the remaining people. Narrow columns show fewer avatars.
- **—** means nobody has been mentioned in that ticket’s discussion.
- Assignees and Mentions stay separate: being mentioned does not mean being assigned.

## Hover and click

Hover an avatar to show the person’s name; hover **+N** to show the remaining names.

```text
           ◉CL
        ┌────────────────────────┐
        │ Claudia (you)          │
        │ Mentioned in discussion│
        └────────────────────────┘
```

Click the Mentions cell to open that ticket’s **Discussion** tab.

## Filter placement

No new toolbar shortcut. Add a collapsible **Mentions** group inside Filter, with a selected-count chip like the existing groups.

```text
Filter
┌─────────────────────────────────┐
│ ▸ Type                          │
│ ▸ Status                        │
│ ▸ Assignees                     │
│ ▾ Mentions                  (1) │
│   ☑ Me                          │
│   ☐ Reg                         │
│   ☐ Gino                        │
│   ☐ Other colleagues…           │
│ ▸ Labels                        │
└─────────────────────────────────┘
```

Selecting **Me** narrows the table to tickets mentioning you; the column still shows everyone mentioned on those tickets. Selecting multiple people matches tickets mentioning **any** selected person. Your name is not duplicated beneath Me.

## Technical approach for a later implementation

- Use the shared ticket table and filter controls; keep discussion text out of ticket-list downloads.
- Verify how mentions are currently stored and how paged, grouped and Roadmap lists obtain tickets before finalizing the data design.
- Prefer indexed mention lookups rather than scanning comment text on every list load. Performance must be measured with a large project, not guaranteed in advance.
- Any required Supabase changes, historical mention backfill and archive/restore updates will be explained and submitted for explicit approval before execution.

**This is a wireframe only; no application or database changes have been made.**
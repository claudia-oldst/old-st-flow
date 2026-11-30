# Ticket upload, archive and rehydrate: bring up to date

## What I found

### Ticket upload (CSV import)
1. **Unassigned tickets get "To do"**: the import sets FE/BE status to "todo" even when nobody is assigned. Our rule is blank until the first assignment.
2. **"For integration" can't be imported**: the FE/BE status reader only knows To do / In progress / Done, so "For integration" becomes "To do".
3. **The template is out of date**: it doesn't show "for_integration", and its example sets a dev status on a row with no assignee.
4. Everything else matches: Type → Epic → Parent rules, Bug parents, inactive people skipped, epics created by name, and Feedback ticket numbers left alone.

### Archive and rehydrate
Archiving saves every column. The problem is restoring:

1. **Restoring breaks for any project with sprint commitments.** Sprint commitments now need a FE/BE side, and the restore step doesn't pass it, so the whole restore fails. The "unplanned" flag is also dropped.
2. **Restoring sends Slack messages.** Restoring re-adds assignees, comments and estimate revisions, which fires the same Slack alerts as live use. That means a flood of DMs.
3. **Restored projects lose project details**: lifecycle status, development start, handover, bug-fixing close, pause and closed dates and reasons, Slack channel, GitHub repo, and client portal version settings.
4. **Restored records lose newer fields:**
   - Epics: their order resets.
   - Tickets: the Thalamus reference (source and ref) is lost.
   - Time logs: the timezone is lost, which shifts the dates used by local-day exports.
   - Discounts: the "applied" date resets to the restore date, which moves discounts into the wrong billing month.
   - Estimate revisions: whether a notification was already sent is lost.
5. **Not kept at all**: Slack notification preferences per project, and people's starred projects. Clearing an archived project also leaves stale rows of both behind.
6. **Feedback ticket numbers** (negative FB-n): I'll confirm the insert step keeps them and doesn't renumber them.

## Changes

### Upload (no database changes)
- New tickets keep a blank FE/BE status. The CSV status is applied only on a side that gets an assignee, and that applies to Proj too.
- Read "For integration" (and variants like "integration" or "for_integration").
- Update the template rows to match.
- Add tests for the status parsing and the blank-unless-assigned rule.

### Archive and rehydrate (database change, needs your OK when I build)
- Add notification preferences and favourites to the archive (archive version 3). Clear them when an archived project is purged.
- Restore all the missing fields listed above. Older archives without these fields still restore, with sensible defaults: sprint commitments without a side are read from the sprint's planned FE/BE where possible, otherwise skipped with a count.
- During a restore, the Slack and GitHub triggers do nothing, using the existing "unarchive" flag the restore step already sets.
- No live project data is changed. This only affects what happens on future archive and restore.

## Technical details
- Upload code: `csv/parsers.ts` (`parseDiscipline`, template), `csv/importTickets.ts` (omit fe/be_status on insert; patch only assigned sides), plus `parsers.test.ts` and `importTickets.test.ts`.
- Migration:
  - `get_project_archive_payload`: version 3, plus `project_notification_prefs` and `project_favorites`.
  - `purge_project_children`: delete those two tables.
  - `rehydrate_project`: add the missing columns for projects, project_epics, tickets, time_logs, epic_discounts, ticket_estimate_changes and sprint_tickets, and insert the two new arrays.
  - Slack triggers (`slack_notify_*_trg`) and the GitHub sync triggers return early when `current_setting('app.allow_unarchive', true) = 'on'`.
- Also check `archive-project` and `rehydrate-project` edge functions for their payload version and row counts, and update the counts.
- Verify `before_ticket_insert` keeps an explicit ticket_number, so Feedback negatives are preserved, and add a guard if it doesn't.

# Roadmap — Thalamus Feedback tickets
- [x] Migration: Feedback type, external_source/external_ref, bot member, numbering triggers skip Feedback, convert RPC, exclusions
- [x] Shared intake helper + thalamus-feedback edge function
- [x] Hide Feedback from normal lists/board/health
- [x] Feedback tab (only when integrated), Convert dialog, From Thalamus badge
- [x] AC generator reads discussion thread
- [x] Secret THALAMUS_FEEDBACK_SECRET + intake URL
- [x] Tests + docs
- [x] Accept and re-host optional Thalamus WebM recordings in the first discussion comment
- [x] Test and deploy recording support (9 tests passed)
- [x] Add shared overall status to Feedback details, list, filtering, grouping and bulk actions; 17 tests passed, preview compiles. Authenticated end-to-end checks unavailable with external unmanaged sign-in.

# Slow-connection ticket loading
- [x] Slim list payload without changing access/filter/sort rules
- [x] Progressive 200-ticket batches, cancellation/retries, deferred live refresh
- [x] Lazy acceptance criteria with safe editing, parent title hydration
- [x] Progress/counts and disable board drag during loading
- [x] Tests: 20 focused tests passed; full suite has unrelated bulk-assignment setup failures and a Playwright spec collected by Vitest
- [ ] Authenticated 3G verification — blocked by external unmanaged sign-in; no managed test session available

# Slack discussion links
- [x] Open discussion alerts directly in the ticket Discussion tab; keep normal ticket defaults
- [x] Test links (9 focused tests passed) and deploy the updated Slack notification function
- [ ] Signed-in Slack-to-Discussion check — blocked because the external Supabase backend cannot provide a managed test session

# Global ticket labels
- [x] Allow pills to wrap across two rows before collapsing to dots; remove reserved icon space and tighten column spacing
- [x] Add the shared bulk Label picker with search/create, partial coverage, and changes-only saving; focused tests pass
- [ ] Signed-in bulk Label save — no managed SSO session; live tickets must not be modified for testing
- [x] Database: labels + ticket_labels, usage lookup, list filter (any selected label), server-side 0hrs/acceptance filters, archive/restore
- [x] Live label updates in lists, labels on directly opened tickets, typed queries
- [x] Labels column in ticket lists (pills, dots on overflow, inline picker/creator)
- [x] Labels in ticket details header
- [x] Labels filter group (Tickets, Feedback, Roadmap)
- [x] Admin Labels tab with in-use warning listing projects
- [x] Tests for label rules (10 passed; 133 across tickets/sprints/feedback/admin)
- [ ] Signed-in visual check — SSO-only sign-in, no test session

# Merged Roadmap bulk selection
- [x] Reuse Tickets bulk bar with Assign, Status, FE, BE and Epic; preserve role rights
- [x] Collapsed discipline (remembered) and Set to menus using existing sprint rules
- [x] Permission/action tests and preview compilation (31 focused tests passed)
- [ ] Signed-in Roadmap verification — external Supabase cannot provide a managed session

# Shared ticket hover preview
- [x] Share preview across parent/child pickers, related ticket rows and Sprint Roadmap
- [x] Show status + Version, conditional estimate rows, and fetch AC only after opening
- [x] Test lazy loading and estimate rules; preview compilation passes (11 focused tests)
- [ ] Signed-in Parent/Child and Roadmap verification — user-managed Supabase cannot provide a managed session

# Assign dialog sprint planning
- [x] Add independent FE/BE sprint and Planned/Committed controls above assignee pills
- [x] Default existing plans first, otherwise current, next, then latest open sprint; use No sprint if only closed sprints remain
- [x] Preserve QA assignment access while restricting sprint controls to PMBA, Operations and Director
- [x] Reuse sprint mutation rules without changing assignees or sending assignment notifications; 35 focused tests and preview compilation pass
- [ ] Signed-in assignment check — external Supabase cannot provide a managed session; do not modify live tickets for testing

# Symmetric parent and child links
- [x] Use the same rules in both pickers, including ticket creation and Feedback conversion
- [x] Allow Bug-under-Bug in the database while retaining numbering, loop checks and role permissions
- [x] 48 focused linking, hover-preview and Feedback-conversion tests pass; applied database rule and safeguards verified; preview compiles
- [ ] Signed-in parent/child flow — blocked because user-managed Supabase cannot provide a managed test session; do not modify live tickets for testing

# Bulk assignment changes only
- [x] Preserve untouched partial assignments across all assignment sections
- [x] Cycle partial assignments through all, none, and original coverage
- [x] Verify save payloads and modal interactions without changing live data — 13 tests pass, including Gino 1/3 and Reg 3/3 after reopening
- [ ] Signed-in live save — no managed SSO session; live tickets must not be modified for testing

# Markdown formatting and larger editors
- [x] Add shared formatting controls and shortcuts to Acceptance Criteria and every Discussion composer
- [x] Increase and auto-grow Discussion writing areas; enlarge Acceptance Criteria
- [x] Render highlighted Markdown consistently; focused tests pass and mock narrow-screen visual checks show no page errors
- [x] Enter sends Discussion messages; Shift+Enter inserts a newline without sending
- [ ] Signed-in editor check — no managed SSO session; live tickets must not be modified for testing

# Slack-style live text editor
- [x] Shared live editor for Acceptance Criteria, Discussion, replies and edits; preserve Markdown and attachments
- [x] Continue numbered/bullet lists on Shift+Enter while Enter submits Discussion
- [x] Test formatting, Markdown round trips, mentions, Enter rules and unsupported-content preservation
- [x] Verify desktop and 644×745 editors: formatted Discussion and replies send/read back; Acceptance Criteria saves/reopens in isolated mock data without page errors
- [ ] Signed-in live editor check — external SSO session unavailable; live tickets must not be modified for testing

# Saved formatting and double Shift+Enter
- [x] Match saved Acceptance Criteria and Discussion formatting to the live editor
- [x] Exit lists, quotes, code blocks and inline formatting on double Shift+Enter; 49 focused tests pass; desktop/mobile isolated save/readback checks pass without page errors

# Mentions column and filter
- [x] Mentions column (you first with coral ring, +N), Mentions filter group (Me + people mentioned on the project), click opens Discussion; checked in the sample-data preview
- [x] Database change applied after approval: `ticket_mentions`, comment trigger, backfill (428 mentions from 357 comments on 218 tickets), `list_project_tickets` `mention_ids` + `mentionIds`, realtime
- [x] Live refresh (`useTicketListRealtime`) and `fetchTicketById` include mentions
- [x] Timed on the largest project (1,639 tickets): mention lookup ~1 ms per 200-ticket page, mention filter ~4 ms
- [ ] Signed-in check with real data — blocked by external sign-in; no test session available

# Sort by mention date (Mentions header)
- [x] Mentions header sorts by latest mention of the people picked in the Mentions filter (anyone when none picked); newest first, unmentioned last
- [x] Ticket list returns `mention_last_at` (approved and applied)
- [ ] Signed-in check with real data — blocked by external sign-in

# Ticket activity log in Discussion
- [x] One merged Discussion feed (threads by first message time, activity lines between), live refresh, no filter switch; 6 tests pass; checked with sample data at desktop and 644×745
- [x] Backup helpers (member remapping, archive row counts) know about activity
- [x] Database change applied after approval: `ticket_activities`, status/label/conversion/parent triggers, realtime, archive/restore/purge (checked live: triggers on, read-only for signed-in users, 0 rows until the next change)
- [x] Retired the app-posted "Bug ticket logged" message (the trigger records it now); typed activity query; pending SQL removed
- [ ] Separate approval: fill in 22 existing labels and move 86 old bug messages into activity
- [ ] Signed-in check with real data — blocked by external sign-in

# Shared platform tables
- [x] Restore original Tickets typography, dividers, subtle hover and header sizing through shared defaults; preserve smaller metadata, graphs, paging and label wrapping. 49 tests and desktop/644×745 sample checks pass; live signed-in verification remains blocked below.
- [x] Audit platform lists: Tickets/Feedback/Roadmap already share TicketsList; review tables and Discounts are migration candidates
- [x] Extract shared table presentation and generic column resizing; adapt Tickets/Feedback/Roadmap
- [x] Migrate Change Requests and Estimate Revisions while retaining graphs and approvals; remove six-row paging and use 600-row ungrouped pages
- [x] Migrate Discounts while preserving filters, sorting, inline editing and management rights
- [x] Verify 72 focused tests and desktop/644×745 sample-data interactions: review pagination/graphs/column visibility/resizing, ticket opening/CR approval readback, Discount save/reopen/cancel/sort, Roadmap selection and sprint cells; preview build OK
- [x] Document shared architecture and intentional exceptions: billing/admin matrices, portal expanded epic panels, health visualisations and print reports; CSV preview remains a specialised bounded import preview
- [ ] Real signed-in verification — user-managed Supabase cannot mint a managed SSO session; no live data changed

# Create Discount window
- [x] Database: `ticket_ids` on discounts, project/non-Feedback check, restore carries links
- [x] Shared draft window for Add tickets and Create discounts
- [x] Reason, Epic, optional Tickets, FE/BE/Project hours, As of date; one line per filled field; picked tickets never fill in hours
- [x] Tickets column in the Discounts table (hover preview, opens the ticket)
- [ ] Signed-in save against a real project — no managed SSO session; live discounts must not be created for testing
- [x] Edit a discount in the same window (one line: reason, epic, tickets, hours, date)
- [x] Create Discount follows the Create Ticket card pattern; tickets use the shared multi-select and never fill in hours

# Discount ticket picker overflow
- [x] Reuse My Time Logs Create Log ticket picker in Create/Edit Discount without changing hours or timelog rules
- [x] Verify long-title containment, multi-selection and discount save/readback using sample data at 1280px and 644px; 38 discount/timelog tests pass
- [ ] Signed-in Create Log selection — no managed SSO session, and sample projects have no eligible assigned tickets

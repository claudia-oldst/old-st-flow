# Create Discount window

## What you will see

- "Create discount" opens the same window as "Add tickets": the same frame, the same numbered card with a title line on top and the fields beneath, the same "Add another" button, Cancel/Create buttons and Ctrl/Cmd+Enter to save. Only the fields inside the card differ. It opens above the Discounts table, which refreshes when you save.
- The Add tickets window itself keeps looking and working exactly as it does now.
- Fields, in order:
  - Discount reason (the title line, required)
  - Epic (the same dropdown as today, required)
  - Tickets (optional, pick several; only tickets from the chosen epic, Feedback excluded)
  - FE hours, BE hours and Project hours (each optional)
  - As of date (defaults to today)
- Picking tickets fills FE, BE and Project hours with the total actual hours of those tickets for each. You can overwrite any number; changing the ticket selection refills only a number you have not edited.
- Saving creates one discount line per filled field (FE, BE, Project), as the table shows them today; a blank or zero field creates no line. At least one field must have hours.
- The Discounts table gains a Tickets column showing the linked ticket IDs (hover for the title, click to open the ticket). Discounts without tickets show a dash.
- Who can create, edit and delete discounts does not change (PM/BA, Operations, Director).
- Billing, the client portal and reports keep using the discount hours exactly as today; linked tickets are for reference only.

## Database change (needs your approval before it is applied)

- A new list, `epic_discount_tickets`, linking a discount line to tickets (discount, ticket). No change to existing discounts, tickets or figures.
- Same access as discounts: project members and PM/BA can view; only PM/BA rights can add or remove links.
- A rule that a linked ticket must belong to the discount's project and cannot be Feedback.
- Deleting a discount or a ticket removes its links.
- Archive, restore and purge are extended so links survive archiving; older archives restore with no links.

## Technical details

- Migration: `CREATE TABLE public.epic_discount_tickets (discount_id uuid references epic_discounts on delete cascade, ticket_id uuid references tickets on delete cascade, created_at, primary key (discount_id, ticket_id))`, index on `ticket_id`, grants to `authenticated`/`service_role`, RLS mirroring `epic_discounts` via the parent row, validation trigger, realtime publication.
- Update `get_project_archive_payload`, `purge_project_children`, `rehydrate_project`, and the row counts in `archive-project/index.ts`; round-trip a fresh payload and one without the new key.
- Extract the frame of `AddTicketsDialog` and the card chrome of `add-dialog/DraftRow` (number, title input, remove button, field grid, Enter-adds-another) into `src/features/_shared/draft-dialog/` (`DraftDialog`, `DraftCard`). `AddTicketsDialog` and `CreateDiscountsDialog` both render through it and pass their own fields; ticket-only fields (type, parent, status, assignees) and each feature's save logic stay in their own feature, so neither imports the other.
- `CreateDiscountsDialog.tsx` supplies the discount fields using `EpicSelect` and the shared multi-select; ticket options come from the project ticket cache (carries `actual_frontend_hours` / `actual_backend_hours` / `actual_project_hours`).
- `useEpicDiscounts.createMany` inserts the discount rows, then the links for each created row; the list query embeds linked ticket IDs.
- `DiscountsList.tsx` adds the Tickets column through the shared `DataTable`, using `TicketHoverPreview`.
- Tests: existing Add tickets tests still pass through the shared frame; FE+BE+Project produce three lines; a blank field produces none; ticket selection prefills actual totals and does not overwrite an edited value; links saved for every created line.

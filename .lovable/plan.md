# Create Discount window

Draft: the Project hours choice is still open and decides one field below.

## What you will see

- "Create discount" opens a window laid out like the create-ticket window, one discount at a time, above the Discounts table. The table refreshes when you save.
- Fields, in order:
  - Discount reason (the title line, required)
  - Epic (the same dropdown as today, required)
  - Tickets (optional, pick several; only tickets from the chosen epic, Feedback excluded)
  - FE hours and BE hours
  - As of date (defaults to today)
- Picking tickets fills FE hours and BE hours with the total actual FE and BE hours of those tickets. You can overwrite either number; changing the ticket selection refills only a number you have not edited.
- Saving creates one discount line for FE and one for BE when both have hours, as today; a blank or zero side creates no line. At least one side must have hours.
- The Discounts table gains a Tickets column showing the linked ticket IDs (hover for the title, click to open the ticket). Discounts without tickets show a dash.
- Who can create, edit and delete discounts does not change (PM/BA, Operations, Director).
- Billing, the client portal and reports keep using the discount hours exactly as today; linked tickets are for reference only.

## Open choice

- Project hours: either a third hours field beside FE and BE, or dropped from this window. Existing Project discounts stay in the table either way.

## Database change (needs your approval before it is applied)

- A new list, `epic_discount_tickets`, linking a discount line to tickets (discount, ticket). No change to existing discounts, tickets or figures.
- Same access as discounts: project members and PM/BA can view; only PM/BA rights can add or remove links.
- A rule that a linked ticket must belong to the discount's project and cannot be Feedback.
- Deleting a discount or a ticket removes its links.
- Archive, restore and purge are extended so links survive archiving; older archives restore with no links.

## Technical details

- Migration: `CREATE TABLE public.epic_discount_tickets (discount_id uuid references epic_discounts on delete cascade, ticket_id uuid references tickets on delete cascade, created_at, primary key (discount_id, ticket_id))`, index on `ticket_id`, grants to `authenticated`/`service_role`, RLS mirroring `epic_discounts` via the parent row, validation trigger, realtime publication.
- Update `get_project_archive_payload`, `purge_project_children`, `rehydrate_project`, and the row counts in `archive-project/index.ts`; round-trip a fresh payload and one without the new key.
- `CreateDiscountsDialog.tsx` rewritten as a single-form dialog reusing the create-ticket dialog layout, `EpicSelect` and the shared multi-select; ticket options come from the project ticket cache (carries `actual_frontend_hours` / `actual_backend_hours`).
- `useEpicDiscounts.createMany` inserts the discount rows, then the links for each created row; the list query embeds linked ticket IDs.
- `DiscountsList.tsx` adds the Tickets column through the shared `DataTable`, using `TicketHoverPreview`.
- Tests: FE+BE produce two lines; one side blank produces one; ticket selection prefills actual totals and does not overwrite an edited value; links saved for every created line.

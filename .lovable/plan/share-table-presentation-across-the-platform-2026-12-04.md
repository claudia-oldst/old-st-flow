# Share table presentation across the platform

## Outcome
Tickets, Change Requests, Estimate Revisions, Discounts and other suitable platform lists will use one shared table implementation, rather than separate tables with similar styling. Keep the review graphs, summary figures, filters and approval actions.

## Why this is the preferred structure
Share the table presentation and interactions, but keep ticket and review data logic separate. This prevents visual drift without making approvals, revision history or graphs depend on ticket-specific rules. Avoid turning `TicketsList` into a large component full of review-mode conditionals. Large-list performance still depends on loading and pagination; sharing the table alone does not make queries faster.

## Approach
1. Extract the reusable table from `TicketsList` into a shared component, and make `TicketsList` use it. Share the column layout, headers, resizing, typography, cell spacing, row borders and hover treatment—not a copied set of styles.
2. Make Change Requests and Estimate Revisions use that same component with their own columns and cell content. Retain ticket opening, requester details, dates, hours, reasons and approve/reject actions. Preserve existing permission checks and calculations.
3. Keep `EpicReviewCard` as the collapsible review summary/graph wrapper, but remove its separate table and hardcoded six-row pagination.
4. Show all matching rows inside expanded groups. For ungrouped project review lists, use the Tickets page size of **600 rows**, with one list-level pagination control instead of pagination inside a card. Keep existing group-level pagination separate from row pagination.
5. Include Sprint Roadmap through its existing `TicketsList` usage, preserving sprint-specific headers, cells, selection, hover previews and movement rules.
6. Replace Discounts' separate flex-based header/rows with the shared table, retaining Epic/Discipline filters, sorting, inline hours/reason editing, date selection and management rights.
7. Audit the remaining platform lists and reuse the shared table where the interaction is genuinely tabular. Keep specialised calendars, Gantt views and print layouts separate rather than forcing them into a ticket layout.

## Technical details
- `TicketsList` currently expects `TicketRow` objects and ticket-specific columns; its `extraColumns` extension appends cells but does not replace the ticket row model.
- The shared table will accept typed column definitions, stable row keys and cell renderers. Ticket-specific grouping, sorting and interactions stay in the Tickets adapter; review-specific filtering and sorting stay in the review adapters.
- Build on the existing design-system table primitives with a ticket-matched variant, rather than introduce a competing visual foundation. Do not globally restyle unrelated tables as a shortcut.
- Estimate Revisions must remain one row per revision, keyed by revision ID: multiple revisions of the same ticket must not be merged into one ticket row.
- Keep graph data and totals based on their existing full scope, not the displayed page slice.
- Preserve other callers of the review wrappers, including optional cost columns and client-facing approval controls; inspect those callers before adapting their table rendering.
- Replace the relevant architecture rules in `AGENTS.md` to describe the shared table.
- Frontend only: no Supabase, schema, function, permission or live-data changes.

## Checks
- Test that two revisions for the same ticket remain separate, groups are not sliced at six rows, and ungrouped pagination uses 600 rows.
- Run the affected ticket selection, shared review and review calculation tests.
- Test Discounts' existing edit/save/cancel and sorting behaviour without changing discount calculations or live records.
- Check both review tabs grouped and ungrouped, ticket opening and approval controls, column visibility/resizing, and unchanged graph scope.
- Check Tickets, Feedback and Roadmap for regressions and verify narrow-screen horizontal scrolling. Use signed-in real data if access is available; otherwise report that verification limit explicitly.
- Complete the platform inventory before implementation and record suitable list migrations and intentionally separate specialised views in the implementation roadmap.
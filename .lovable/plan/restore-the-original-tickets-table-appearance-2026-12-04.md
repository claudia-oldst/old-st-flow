# Restore the original Tickets table appearance

## Goal
Use the **Tickets table from before the last change** as the visual standard—not the new shared-table appearance. Make Change Requests, Estimate Revisions and Discounts match that standard, with Feedback and Sprint Roadmap retaining the same Tickets look.

## Confirmed regression
The last change replaced the Tickets table’s 14px base text with a shared 12px base, forced 12px text onto cells, changed row dividers and hover backgrounds, and replaced its header controls. This was not a visually neutral extraction.

## Changes
1. Restore the original Tickets typography: 14px base content, retaining the original smaller ticket IDs, metadata and numeric styles where deliberately used.
2. Make the shared table reproduce the original Tickets header, spacing, alignment, subtle dividers and hover/selection appearance. Preserve compact two-row labels, narrow label spacing and the larger checkbox click areas.
3. Apply those same defaults to Change Requests, Estimate Revisions and Discounts; remove conflicting local styles where they prevent matching the original Tickets presentation. Keep each table’s necessary columns and actions.
4. Retain the shared implementation—correct its appearance rather than undoing reuse. Keep review graphs, grouping, sorting, column resizing/visibility and the pagination improvements; do not reintroduce the six-row limit.

## Technical details
- Use the version immediately before commit `e3d58170` as the visual reference.
- Correct `DataTable` defaults and its header controls, then adjust feature-specific overrides only where needed.
- Preserve existing data loading, calculations, permissions and mutations. No Supabase, database or live-data changes.

## Verification
- Compare representative populated tables against the original Tickets reference at desktop and narrow-screen sizes.
- Check Tickets, Feedback, Roadmap, Change Requests, Estimate Revisions and Discounts, including grouped and ungrouped views.
- Confirm label wrapping, selection, sorting, resizing, graphs and pagination still work; run the affected existing tests.
- If signed-in access remains unavailable, clearly distinguish sample-data visual checks from live verification.

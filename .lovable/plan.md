# Estimates filter group

## Changes
- Replace the existing standalone **Estimate vs actual** group with a collapsed **Estimates** group in the shared ticket filter.
- Inside it, show one flat list of checkboxes: **0hrs FE Estimate**, **0hrs BE Estimate**, **0hrs Project Estimate**, followed by the existing colour-based Estimate vs Actual options.
- No subsections, nested groups, or extra headings; use the same layout as the other filter groups.
- Show the combined selected-option count beside the Estimates group name, matching the other collapsed groups.
- Apply this wherever the shared estimate/health filter is enabled, including Tickets and Sprint Roadmap.

## Matching rules
- Use each ticket's **current estimate**, including approved revisions, rather than its original estimate.
- A selected zero-hour option matches when its corresponding estimate is exactly **0 hours**, regardless of assignment.
- Selecting multiple zero-hour options uses **AND**: every selected discipline must have a zero estimate. Selecting **0hrs FE Estimate** and **0hrs BE Estimate** therefore only shows tickets with both FE = 0h and BE = 0h.
- If Estimate vs Actual options are also selected, tickets must satisfy both the zero-hour selection and the colour selection; other active filters still apply normally.
- Clear filters resets these selections too.

## Technical details
- Reuse the existing filter primitives and shared `applyFilters` logic; retain the existing `health` section identifier for compatibility with callers.
- Add an optional zero-estimate selection field so existing saved filter values remain compatible.
- Filter the already-loaded ticket estimates: no extra downloads, Supabase changes, or live-data updates.

## Verification
- Add tests for each discipline at exactly 0h versus a positive estimate, current versus original estimates, AND matching for multiple selections (FE = 0h and BE = 0h matches; either positive fails), and combinations with health and other filters.
- Run the relevant filter tests and check the expanded group and selection count in the page where access is available.

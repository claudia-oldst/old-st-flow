# Estimates filter group

## Changes
- Replace the existing standalone **Estimate vs actual** group with a collapsed **Estimates** group in the shared ticket filter.
- Inside it, show two labelled subsections:
  - **Estimates:** checkboxes for **0hrs FE Estimate**, **0hrs BE Estimate**, and **0hrs Project Estimate**.
  - **Estimates vs Actual:** retain the existing colour-based options and their behaviour.
- Show the combined selected-option count beside the Estimates group name, matching the other collapsed groups.
- Apply this wherever the shared estimate/health filter is enabled, including Tickets and Sprint Roadmap.

## Matching rules
- Use each ticket's **current estimate**, including approved revisions, rather than its original estimate.
- A selected zero-hour option matches when its corresponding estimate is exactly **0 hours**, regardless of assignment.
- Selecting multiple zero-hour options matches tickets with **any** of those selected estimates at zero.
- If Estimates vs Actual options are also selected, tickets must satisfy both subsections; other active filters still apply normally.
- Clear filters resets these selections too.

## Technical details
- Reuse the existing filter primitives and shared `applyFilters` logic; retain the existing `health` section identifier for compatibility with callers.
- Add an optional zero-estimate selection field so existing saved filter values remain compatible.
- Filter the already-loaded ticket estimates: no extra downloads, Supabase changes, or live-data updates.

## Verification
- Add tests for each discipline at exactly 0h versus a positive estimate, current versus original estimates, multiple selections, and combinations with health and other filters.
- Run the relevant filter tests and check the expanded group and selection count in the page where access is available.

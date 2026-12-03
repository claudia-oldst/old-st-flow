# Round hours in Slack estimate-review messages

## Change
- Display hours rounded to **at most two decimal places**, removing unnecessary trailing zeros.
- Examples from your screenshot: `0.459999…h` → `0.46h`, `1.6667h` → `1.67h`, `4.529999…h` → `4.53h`; keep `1h` and `3.5h` as they are.
- Apply the same formatting to individual requests, grouped requests, rejection notifications, and the individual request's plain-text fallback.
- Only the displayed text changes: stored hours, calculations, recipients, and approval rules remain unchanged. Existing Slack messages are not rewritten.

## Technical details
The Slack notification function currently inserts hours directly using `Number(...)`. Add a small shared formatter for these message paths and tests covering the examples above, integers, and one-decimal values.

## Approval and checks
Approval authorizes updating and deploying the **Supabase Slack notification function only**; no schema, policy, trigger, or live-data changes.
Run focused formatter tests and verify generated message text without sending test notifications to colleagues.
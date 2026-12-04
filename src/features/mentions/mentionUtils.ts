/** Most avatars shown in a Mentions cell before the "+N" chip. */
export const MAX_MENTION_AVATARS = 3;

/** Each mentioned person once, with the signed-in user first. */
export function orderMentions(ids: string[] | undefined, currentUserId?: string | null): string[] {
  const unique = [...new Set(ids ?? [])];
  if (!currentUserId || !unique.includes(currentUserId)) return unique;
  return [currentUserId, ...unique.filter((id) => id !== currentUserId)];
}

/**
 * When the ticket's latest relevant mention happened (ms), or null when there is none.
 * Relevant = the people picked in the Mentions filter, or everyone when nobody is picked.
 */
export function latestMentionAt(
  lastAt: Record<string, string> | undefined,
  selected?: string[],
): number | null {
  if (!lastAt) return null;
  const ids = selected?.length ? selected : Object.keys(lastAt);
  let latest: number | null = null;
  for (const id of ids) {
    const ms = lastAt[id] ? Date.parse(lastAt[id]) : NaN;
    if (!Number.isNaN(ms) && (latest === null || ms > latest)) latest = ms;
  }
  return latest;
}

/** Orders tickets by latest relevant mention; tickets without one stay last in both directions. */
export function compareByLatestMention(a: number | null, b: number | null, dir: "asc" | "desc"): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

/** Ticket matches when any selected person was mentioned in its discussion. */
export function mentionFilterMatch(ticketMentionIds: string[] | undefined, selected: string[] | undefined): boolean {
  if (!selected?.length) return true;
  return (ticketMentionIds ?? []).some((id) => selected.includes(id));
}

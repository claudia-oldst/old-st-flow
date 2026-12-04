/** Most avatars shown in a Mentions cell before the "+N" chip. */
export const MAX_MENTION_AVATARS = 3;

/** Each mentioned person once, with the signed-in user first. */
export function orderMentions(ids: string[] | undefined, currentUserId?: string | null): string[] {
  const unique = [...new Set(ids ?? [])];
  if (!currentUserId || !unique.includes(currentUserId)) return unique;
  return [currentUserId, ...unique.filter((id) => id !== currentUserId)];
}

/** Ticket matches when any selected person was mentioned in its discussion. */
export function mentionFilterMatch(ticketMentionIds: string[] | undefined, selected: string[] | undefined): boolean {
  if (!selected?.length) return true;
  return (ticketMentionIds ?? []).some((id) => selected.includes(id));
}

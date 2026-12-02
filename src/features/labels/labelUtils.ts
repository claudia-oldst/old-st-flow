/** A global ticket label (shared across every project). */
export interface Label {
  id: string;
  name: string;
  /** #RRGGBB */
  color: string;
}

export const LABEL_NAME_MAX = 40;

/** Curated swatches; new labels take the first one no other label uses yet. */
export const LABEL_PALETTE = [
  "#F76C5E", "#FFCD71", "#4ADE80", "#60A5FA", "#C084FC", "#F472B6",
  "#2DD4BF", "#FB923C", "#A3E635", "#818CF8", "#F87171", "#38BDF8",
  "#E879F9", "#FACC15", "#34D399", "#94A3B8",
];

/** Same tidy-up the database applies: no leading #, single spaces, trimmed. */
export function normalizeLabelName(raw: string): string {
  return raw.trim().replace(/^#+/, "").trim().replace(/\s+/g, " ");
}

export function sameLabelName(a: string, b: string): boolean {
  return normalizeLabelName(a).toLowerCase() === normalizeLabelName(b).toLowerCase();
}

export function isHexColor(v: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(v.trim());
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

/** A colour no existing label uses: palette first, then evenly spread hues. */
export function nextLabelColor(used: string[]): string {
  const taken = new Set(used.map((c) => c.toUpperCase()));
  const free = LABEL_PALETTE.find((c) => !taken.has(c.toUpperCase()));
  if (free) return free;
  for (let i = 0; i < 360; i++) {
    const hex = hslToHex((i * 137.508) % 360, 0.7, 0.62);
    if (!taken.has(hex)) return hex;
  }
  return LABEL_PALETTE[taken.size % LABEL_PALETTE.length];
}

/** Ticket matches when it has any of the selected labels ("_none" = no labels). */
export function labelFilterMatch(ticketLabelIds: string[] | undefined, selected: string[] | undefined): boolean {
  if (!selected?.length) return true;
  const ids = ticketLabelIds ?? [];
  if (ids.length === 0) return selected.includes("_none");
  return ids.some((id) => selected.includes(id));
}

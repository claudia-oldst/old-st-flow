import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { LABEL_PALETTE, isHexColor } from "./labelUtils";

/** Curated swatches plus a hex field. Calls onChange only with valid #RRGGBB values. */
export function LabelColorPicker({ value, onChange, taken = [] }: {
  value: string;
  onChange: (color: string) => void;
  /** Colours other labels already use; shown dimmed so a fresh one is easy to pick. */
  taken?: string[];
}) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const usedSet = new Set(taken.map((c) => c.toUpperCase()));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-8 gap-1.5">
        {LABEL_PALETTE.map((c) => {
          const selected = c.toUpperCase() === value.toUpperCase();
          return (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              title={usedSet.has(c.toUpperCase()) && !selected ? `${c} (already used)` : c}
              onClick={() => onChange(c)}
              className={cn(
                "h-5 w-5 rounded-full flex items-center justify-center ring-offset-1 ring-offset-background transition",
                selected ? "ring-2 ring-foreground" : "hover:scale-110",
                usedSet.has(c.toUpperCase()) && !selected && "opacity-35",
              )}
              style={{ background: c }}
            >
              {selected && <Check className="h-3 w-3 text-background" strokeWidth={3} />}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <span className="h-5 w-5 rounded-full shrink-0 ring-1 ring-white/10" style={{ background: isHexColor(hex) ? hex : "transparent" }} />
        <input
          aria-label="Hex colour"
          value={hex}
          maxLength={7}
          onChange={(e) => {
            let v = e.target.value.trim();
            if (v && !v.startsWith("#")) v = `#${v}`;
            setHex(v);
            if (isHexColor(v)) onChange(v.toUpperCase());
          }}
          className={cn(
            "h-7 flex-1 min-w-0 rounded-md bg-white/[0.03] hairline px-2 text-xs font-mono outline-none focus:ring-1 focus:ring-ring",
            hex && !isHexColor(hex) && "ring-1 ring-destructive",
          )}
          placeholder="#60A5FA"
        />
      </div>
    </div>
  );
}

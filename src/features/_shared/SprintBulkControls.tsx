import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePersistentState } from "@/hooks/usePersistentState";

export type BulkDisc = "both" | "FE" | "BE";
export type SprintBulkState = "none" | "planned" | "committed";
export interface SprintBulkOptions {
  sprintNumber: number | undefined;
  onSet: (discipline: BulkDisc, state: SprintBulkState) => Promise<void> | void;
}

export function SprintBulkControls({ sprintNumber, onSet, disabled }: SprintBulkOptions & { disabled?: boolean }) {
  const [cached, setCached] = usePersistentState<BulkDisc>("roadmap_bulk_discipline", "both", { storage: "local" });
  const disc = cached === "FE" || cached === "BE" ? cached : "both";
  const [discOpen, setDiscOpen] = useState(false);
  const [stateOpen, setStateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const label = (d: BulkDisc) => d === "both" ? "FE + BE" : d;
  const apply = async (state: SprintBulkState) => {
    if (disabled || busy || sprintNumber === undefined) return;
    setStateOpen(false);
    setBusy(true);
    try { await onSet(disc, state); } finally { setBusy(false); }
  };
  return <>
    <Popover open={discOpen} onOpenChange={setDiscOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" disabled={disabled || busy} className="h-8 px-3 text-xs gap-1.5 text-dim" aria-label={`Sprint discipline: ${label(disc)}`}>
          {label(disc)} <ChevronDown className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-40 p-1">
        {(["both", "FE", "BE"] as BulkDisc[]).map((d) => <Button key={d} variant="ghost" className="w-full justify-start h-8 text-xs gap-2" onClick={() => { setCached(d); setDiscOpen(false); }}>
          <span className="w-4">{disc === d && <Check className="h-3.5 w-3.5" />}</span>{label(d)}
        </Button>)}
      </PopoverContent>
    </Popover>
    <Popover open={stateOpen} onOpenChange={setStateOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" disabled={disabled || busy || sprintNumber === undefined} className="h-8 px-3 text-xs gap-1.5 text-dim">
          Set to <span className="text-dimmer">in S{sprintNumber ?? "–"}</span><ChevronDown className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-44 p-1">
        {(["none", "planned", "committed"] as SprintBulkState[]).map((s) => <Button key={s} variant="ghost" className="w-full justify-start h-8 text-xs capitalize" disabled={busy || disabled} onClick={() => void apply(s)}>{s}</Button>)}
      </PopoverContent>
    </Popover>
  </>;
}
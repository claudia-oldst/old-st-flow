import { useEffect, useState } from "react";
import { Tag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLabels } from "./useLabels";
import { LabelPill } from "./LabelPill";
import { LabelSelectPopover } from "./LabelSelectPopover";
import { setTicketLabel } from "./ticketLabelsApi";
import type { Label } from "./labelUtils";

/** Labels row for the ticket details header: removable pills plus a small add button. */
export function TicketLabelsEditor({ ticket }: { ticket: { id: string; project_id: string; label_ids?: string[] } }) {
  const qc = useQueryClient();
  const { byId } = useLabels();
  const propIds = ticket.label_ids ?? [];
  const propSig = propIds.join(",");
  const [ids, setIds] = useState<string[]>(propIds);
  // Follow the list cache (and other people's edits) for this ticket.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setIds(propIds), [ticket.id, propSig]);

  const toggle = async (labelId: string, on: boolean) => {
    const before = ids;
    setIds(on ? [...new Set([...before, labelId])] : before.filter((id) => id !== labelId));
    try {
      await setTicketLabel(qc, ticket, before, labelId, on);
    } catch (e) {
      setIds(before);
      toast.error(e instanceof Error ? e.message : "Could not update labels");
    }
  };

  const labels = ids.map((id) => byId.get(id)).filter((l): l is Label => !!l);
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {labels.map((l) => <LabelPill key={l.id} label={l} onRemove={() => toggle(l.id, false)} />)}
      <LabelSelectPopover selectedIds={ids} onToggle={toggle}>
        <button
          type="button"
          className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full text-[10px] text-dimmer hairline border-dashed hover:text-foreground hover:bg-white/[0.04] transition"
        >
          <Tag className="h-2.5 w-2.5" /> {labels.length ? "Label" : "Add label"}
        </button>
      </LabelSelectPopover>
    </div>
  );
}

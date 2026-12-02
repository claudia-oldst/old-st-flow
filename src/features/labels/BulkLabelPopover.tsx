import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Tags } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { refreshTicketRows } from "@/features/tickets/ticketCachePatch";
import { LabelSelectPopover } from "./LabelSelectPopover";
import { bulkLabelCoverage, setBulkTicketLabel } from "./bulkLabelsApi";

export function BulkLabelPopover({ projectId, ticketIds, disabled = false }: {
  projectId: string; ticketIds: string[]; disabled?: boolean;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const ids = [...new Set(ticketIds)].sort();
  const key = ["bulkTicketLabels", projectId, ids];
  const links = useQuery({
    queryKey: key,
    enabled: open && ids.length > 0,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("ticket_labels").select("ticket_id,label_id").in("ticket_id", ids);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const coverage = bulkLabelCoverage(ids, links.data ?? []);
  const toggle = async (labelId: string, on: boolean) => {
    if (saving || links.isFetching || !links.data) return;
    setSaving(true);
    try {
      await setBulkTicketLabel(ids, labelId, on);
      qc.setQueryData(key, on
        ? [...links.data.filter((link) => link.label_id !== labelId), ...ids.map((ticket_id) => ({ ticket_id, label_id: labelId }))]
        : links.data.filter((link) => link.label_id !== labelId));
      toast.success(`Label ${on ? "added to" : "removed from"} ${ids.length} ticket${ids.length === 1 ? "" : "s"}`);
      await refreshTicketRows(qc, projectId, ids);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update labels");
      await links.refetch();
    } finally {
      setSaving(false);
    }
  };

  return <LabelSelectPopover selectedIds={coverage.all} partialIds={coverage.partial}
    onToggle={toggle} onOpenChange={setOpen} align="center" side="top"
    statusMessage={links.isError ? "Could not load ticket labels. Close and reopen to retry." : links.isFetching ? "Loading ticket labels…" : saving ? "Saving…" : undefined}
    disabled={disabled || saving || links.isFetching || !links.data}>
    <Button variant="ghost" size="sm" disabled={disabled || saving}
      className="h-8 px-3 text-xs gap-1.5 text-dim">
      <Tags className="h-3.5 w-3.5" /> Label
    </Button>
  </LabelSelectPopover>;
}
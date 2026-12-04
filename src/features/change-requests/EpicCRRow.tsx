import { DataTableRow, DataTableCell } from "@/features/_shared/table/DataTable";
import { format } from "date-fns";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatHours } from "@/lib/utils";
import { formatGBP } from "@/features/client-portal/types";
import type { TicketRow } from "@/features/tickets/useProjectTickets";
import { StatusBadge } from "@/features/_shared/estimate-ui/StatusBadge";

interface Props {
  ticket: TicketRow;
  canReview: boolean;
  hideReject?: boolean;
  memberNames: Record<string, string>;
  ratePerHour?: number;
  onApprove: (t: TicketRow) => void;
  onReject: (t: TicketRow) => void;
  onOpenTicket?: (t: TicketRow) => void;
}

export function EpicCRRow({
  ticket: t, canReview, hideReject, memberNames, ratePerHour,
  onApprove, onReject, onOpenTicket,
}: Props) {
  return (
    <DataTableRow>
      <DataTableCell columnKey="id" className="font-mono text-xs">
        <Button variant="ghost" size="sm"
          type="button"
          onClick={() => onOpenTicket?.(t)}
          className="h-auto p-0 text-xs font-mono text-foreground hover:text-primary hover:bg-transparent transition"
        >
          {t.formatted_id}
        </Button>
      </DataTableCell>
      <DataTableCell columnKey="title" className="max-w-[420px]">
        <span className="truncate block" title={t.title}>{t.title}</span>
      </DataTableCell>
      <DataTableCell columnKey="fe" className="text-right text-xs font-mono text-dim">
        {t.ticket_type === "Proj" ? "—" : formatHours(t.current_fe_estimate)}
      </DataTableCell>
      <DataTableCell columnKey="be" className="text-right text-xs font-mono text-dim">
        {t.ticket_type === "Proj"
          ? formatHours(t.current_project_estimate)
          : formatHours(t.current_be_estimate)}
      </DataTableCell>
      {ratePerHour !== undefined && (
        <DataTableCell columnKey="cost" className="text-right text-xs font-mono text-dim">
          {formatGBP(
            (t.ticket_type === "Proj"
              ? Number(t.current_project_estimate)
              : Number(t.current_fe_estimate) + Number(t.current_be_estimate)
            ) * ratePerHour,
          )}
        </DataTableCell>
      )}
      <DataTableCell columnKey="created" className="text-xs text-dimmer whitespace-nowrap">
        {format(new Date(t.created_at), "d MMM")}
      </DataTableCell>

      <DataTableCell columnKey="status" className=""><StatusBadge status={t.cr_approval} /></DataTableCell>
      <DataTableCell columnKey="approved" className="text-xs text-dimmer whitespace-nowrap">
        {t.cr_approval === "approved" && t.cr_decided_at ? (
          <div className="flex flex-col leading-tight">
            <span>{format(new Date(t.cr_decided_at), "d MMM")}</span>
            {t.cr_decided_by === null ? (
              <span className="text-xs text-health-good font-mono" title="Approved by client">
                Client
              </span>
            ) : (
              <span
                className="text-xs text-dim truncate max-w-[140px]"
                title={memberNames[t.cr_decided_by] ?? ""}
              >
                {memberNames[t.cr_decided_by] ?? "…"}
              </span>
            )}
          </div>
        ) : "—"}
      </DataTableCell>
      <DataTableCell columnKey="actions" className="text-right">
        {canReview && t.cr_approval === "pending" ? (
          <div className="inline-flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-health-good hover:text-health-good hover:bg-health-good/10"
              onClick={() => onApprove(t)}
            >
              <Check className="h-3.5 w-3.5 mr-1" /> Approve
            </Button>
            {!hideReject && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-health-bad hover:text-health-bad hover:bg-health-bad/10"
                onClick={() => onReject(t)}
              >
                <X className="h-3.5 w-3.5 mr-1" /> Reject
              </Button>
            )}
          </div>
        ) : (
          <span className="text-dimmer text-xs">—</span>
        )}
      </DataTableCell>
    </DataTableRow>
  );
}

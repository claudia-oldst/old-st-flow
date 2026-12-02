import { Bookmark, GitBranch, Pencil, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TicketRow } from "@/features/tickets/useProjectTickets";
import type { Status, TicketType } from "@/lib/types";
import { displayTitle } from "@/lib/utils";
import { StatusBadge } from "@/features/_shared/estimate-ui/StatusBadge";
import { GithubIssueBadge } from "@/features/github/GithubIssueBadge";
import { emitOpenTicket } from "@/features/tickets/openTicketEvent";
import { CopyTicketLinkButton } from "./CopyTicketLinkButton";
import { TicketLabelsEditor } from "@/features/labels/TicketLabelsEditor";


export function TicketDetailHeader({
  ticket,
  status,
  editing,
  title,
  setTitle,
  canEdit = false,
  onStartEdit,
  onSave,
  onCancel,
  onChangeType,
  onConvert,
}: {
  canEdit?: boolean;
  onStartEdit?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
  onChangeType?: (type: TicketType) => void | Promise<void>;
  onConvert?: () => void;
  ticket: TicketRow;
  status: Status | undefined;
  editing: boolean;
  title: string;
  setTitle: (v: string) => void;
}) {

  return (
    <SheetHeader className="space-y-2 shrink-0">
      <div className="flex items-center gap-2 text-xs">
        <span className="font-mono text-dimmer">{ticket.formatted_id}</span>
        <GithubIssueBadge projectId={ticket.project_id} issueNumber={ticket.github_issue_number} />
        {ticket.ticket_type === "Feedback" ? (
          <>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/5 hairline">Feedback</span>
            {canEdit && onConvert && (
              <Button size="sm" onClick={onConvert} className="h-6 px-2 text-[11px]">Convert to ticket</Button>
            )}
          </>
        ) : canEdit && onChangeType ? (
          <Select value={ticket.ticket_type} onValueChange={(v) => onChangeType(v as TicketType)}>
            <SelectTrigger className="h-6 w-auto gap-1 px-2 py-0 text-[10px] rounded-full bg-white/5 hairline border-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Standard">Standard</SelectItem>
              <SelectItem value="Bug">Bug</SelectItem>
              <SelectItem value="CR">CR</SelectItem>
              <SelectItem value="Proj">Proj</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          ticket.ticket_type !== "Standard" && (
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/5 hairline">{ticket.ticket_type}</span>
          )
        )}


        {ticket.external_source === "thalamus" && (
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">From Thalamus</span>
        )}
        {ticket.ticket_type === "CR" && (
          <StatusBadge status={ticket.cr_approval} />
        )}
        {ticket.epic_name && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-white/5 hairline">
            <Bookmark className="h-2.5 w-2.5" /> {ticket.epic_name}
          </span>
        )}
        {ticket.version && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] bg-white/5 hairline font-mono">
            {ticket.version}
          </span>
        )}
        {ticket.parent && (
          <button
            type="button"
            onClick={() => ticket.parent && emitOpenTicket(ticket.parent.id)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-white/5 hairline hover:bg-white/10 hover:text-foreground transition cursor-pointer"
            title={`Open parent: ${ticket.parent.title ?? ticket.parent.formatted_id}`}
          >
            <GitBranch className="h-2.5 w-2.5" />
            <span className="font-mono">{ticket.parent.formatted_id}</span>
          </button>
        )}
      </div>
      <SheetTitle className="text-left text-xl">
        {editing ? (
          <div className="flex items-center gap-2">
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); onSave?.(); }
                if (e.key === "Escape") { e.preventDefault(); onCancel?.(); }
              }}
              className="text-xl"
            />
            <Button size="sm" variant="ghost" onClick={onSave} className="h-8 w-8 p-0" aria-label="Save title">
              <Check className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={onCancel} className="h-8 w-8 p-0" aria-label="Cancel">
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="group flex items-center gap-2">
            <span>{displayTitle(ticket.title, ticket.ticket_type)}</span>
            <CopyTicketLinkButton projectId={ticket.project_id} ticketId={ticket.id}
              formattedId={ticket.formatted_id} title={displayTitle(ticket.title, ticket.ticket_type)} />
            {canEdit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onStartEdit}
                className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition"
                aria-label="Edit title"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </SheetTitle>
      <TicketLabelsEditor ticket={ticket} />
    </SheetHeader>
  );
}

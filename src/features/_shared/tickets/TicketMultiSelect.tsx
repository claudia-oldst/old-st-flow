import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn, displayTitle } from "@/lib/utils";

export interface TicketSelectOption {
  id: string;
  formatted_id: string;
  title: string;
  ticket_type: string;
}

/** Shared Create Log / discount picker; callers own eligibility and selection rules. */
export function TicketMultiSelect({ tickets, selected, onToggle, placeholder = "Ticket", disabled = false, className }: {
  tickets: TicketSelectOption[];
  selected: string[];
  onToggle: (ticket: TicketSelectOption) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const ticket = selected.length === 1 ? tickets.find((t) => t.id === selected[0]) : undefined;
  const label = selected.length === 0 ? placeholder : ticket
    ? `${ticket.formatted_id} ${displayTitle(ticket.title, ticket.ticket_type)}`
    : `${selected.length} ticket${selected.length === 1 ? "" : "s"} selected`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-label="Tickets" aria-expanded={open}
          disabled={disabled} title={label}
          className={cn("h-8 text-xs w-full min-w-0 max-w-full justify-between gap-1 font-normal", className)}>
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[--radix-popover-trigger-width] max-w-[calc(100vw-2rem)]" align="start">
        <Command filter={(value, search) => value.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0}>
          <CommandInput placeholder="Search tickets…" />
          <CommandList>
            <CommandEmpty>No tickets found.</CommandEmpty>
            <CommandGroup>
              {tickets.map((t) => (
                <CommandItem key={t.id} value={`${t.formatted_id} ${t.title}`} onSelect={() => onToggle(t)}
                  title={`${t.formatted_id} ${displayTitle(t.title, t.ticket_type)}`} aria-selected={selectedSet.has(t.id)}>
                  <Check className={cn("h-3.5 w-3.5 mr-2 shrink-0", selectedSet.has(t.id) ? "opacity-100" : "opacity-0")} />
                  <span className="font-mono text-dimmer text-xs mr-2 shrink-0">{t.formatted_id}</span>
                  <span className="min-w-0 truncate">{displayTitle(t.title, t.ticket_type)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
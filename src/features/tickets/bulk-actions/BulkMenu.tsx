import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  icon: LucideIcon;
  label: string;
  title: string;
  disabled?: boolean;
  width?: string;
  align?: "start" | "center" | "end";
  children: React.ReactNode;
}

/** Trigger button + popover used for each menu in the bulk-actions bar. */
export function BulkMenu({
  icon: Icon,
  label,
  title,
  disabled,
  width = "w-56",
  align = "center",
  children,
}: Props) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm"
          disabled={disabled}
          className="h-8 px-3 text-xs gap-1.5 text-dim"
        >
          <Icon className="h-3.5 w-3.5" /> {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className={`${width} p-1`} align={align} side="top">
        <div className="text-[10px] uppercase tracking-wider text-dimmer px-2 py-1.5">
          {title}
        </div>
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** A single picker row inside a BulkMenu popover. */
export function BulkMenuRow({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button variant="ghost"
      onClick={onClick}
      className="w-full h-auto justify-start gap-2 px-2 py-1.5 text-sm text-left font-normal"
    >
      {children}
    </Button>
  );
}

import { GroupBySelect as SharedGroupBySelect } from "@/features/_shared/table/GroupBySelect";
import type { GroupBy } from "@/features/tickets/TicketsList";

const ALL: Array<{ value: GroupBy; label: string }> = [
  { value: "none", label: "None" },
  { value: "status", label: "Status" },
  { value: "assignee", label: "Assignee" },
  { value: "type", label: "Type" },
  { value: "epic", label: "Epic" },
  { value: "version", label: "Version" },
  { value: "fe_status", label: "FE status" },
  { value: "be_status", label: "BE status" },
];

/** Ticket choices for the shared "Group by" dropdown (toolbars and sprint planning). */
export function GroupBySelect({
  value,
  onChange,
  label = "Group by",
  className = "w-[140px]",
  options,
}: {
  value: GroupBy;
  onChange: (g: GroupBy) => void;
  label?: string | null;
  className?: string;
  /** Restrict the choices; defaults to all. */
  options?: GroupBy[];
}) {
  return (
    <SharedGroupBySelect value={value} onChange={onChange} label={label} className={className}
      options={options ? ALL.filter((o) => options.includes(o.value)) : ALL} />
  );
}

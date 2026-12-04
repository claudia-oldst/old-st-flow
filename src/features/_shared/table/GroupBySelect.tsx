import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** The one "Group by" dropdown for every grouped list. */
export function GroupBySelect<T extends string>({
  value, onChange, options, label = "Group by", className = "w-[140px]",
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  label?: string | null;
  className?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      {label && <span className="text-xs text-dim">{label}</span>}
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger className={`h-8 text-xs ${className}`} aria-label="Group by">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

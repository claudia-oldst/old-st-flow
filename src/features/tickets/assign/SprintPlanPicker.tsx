import { format, parseISO } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SprintDiscipline } from "@/features/sprints/types";
import type { SprintLite } from "@/features/sprints/roadmap/cellRules";
import type { AssignSprintSelection, AssignSprintState } from "./assignSprintPlan";

const NONE = "__none__";
const date = (value: string) => format(parseISO(value), "d/M");

export function SprintPlanPicker({
  discipline,
  sprints,
  value,
  allowNone,
  disabled,
  onChange,
}: {
  discipline: SprintDiscipline;
  sprints: SprintLite[];
  value: AssignSprintSelection;
  allowNone: boolean;
  disabled?: boolean;
  onChange: (value: AssignSprintSelection) => void;
}) {
  const name = discipline === "FE" ? "Frontend" : "Backend";
  return (
    <div className="mb-3 rounded-lg bg-surface-2/60 hairline p-2.5" data-testid={`${discipline}-sprint-plan`}>
      <div className="mb-2 text-[11px] font-medium text-dim">Sprint plan</div>
      <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
        <Select
          value={value.sprintId ?? NONE}
          disabled={disabled}
          onValueChange={(sprintId) => onChange({ ...value, sprintId: sprintId === NONE ? null : sprintId })}
        >
          <SelectTrigger aria-label={`${name} sprint`} className="h-8 min-w-0 bg-background/60 text-xs">
            <SelectValue placeholder="No sprint" />
          </SelectTrigger>
          <SelectContent>
            {(allowNone || !value.sprintId) && <SelectItem value={NONE}>No sprint</SelectItem>}
            {sprints.map((s) => (
              <SelectItem key={s.id} value={s.id} className="text-xs">
                Sprint {s.sprint_number} · {date(s.start_date)}–{date(s.end_date)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={value.state}
          disabled={disabled || !value.sprintId}
          onValueChange={(state: AssignSprintState) => onChange({ ...value, state })}
        >
          <SelectTrigger aria-label={`${name} sprint state`} className="h-8 bg-background/60 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="planned">Planned</SelectItem>
            <SelectItem value="committed">Committed</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

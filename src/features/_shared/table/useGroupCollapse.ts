import { useCallback, useState } from "react";

/** Collapse state shared by every grouped list; groups start collapsed, as in Tickets. */
export function useGroupCollapse(keys: string[], defaultCollapsed = true) {
  const [state, setState] = useState<Record<string, boolean>>({});
  const isCollapsed = useCallback((key: string) => state[key] ?? defaultCollapsed, [state, defaultCollapsed]);
  const toggle = useCallback(
    (key: string) => setState((c) => ({ ...c, [key]: !(c[key] ?? defaultCollapsed) })),
    [defaultCollapsed],
  );
  const allCollapsed = keys.length > 0 && keys.every((k) => isCollapsed(k));
  const toggleAll = () => setState(Object.fromEntries(keys.map((k) => [k, !allCollapsed])));
  return { isCollapsed, toggle, allCollapsed, toggleAll };
}

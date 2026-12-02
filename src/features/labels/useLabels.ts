import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeInvalidate } from "@/hooks/useRealtimeInvalidate";
import { normalizeLabelName, sameLabelName, type Label } from "./labelUtils";

export const LABELS_KEY = ["labels"] as const;

// The generated database types catch up after the labels migration runs.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const labelsTable = () => (supabase as any).from("labels");

export async function fetchLabels(): Promise<Label[]> {
  const { data, error } = await labelsTable().select("id, name, color").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as Label[];
}

/** Every global label, sorted by name, kept live across tabs and people. */
export function useLabels() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: LABELS_KEY, queryFn: fetchLabels, staleTime: 60_000 });
  useRealtimeInvalidate([{ table: "labels" }], LABELS_KEY);
  const labels = useMemo(() => query.data ?? [], [query.data]);
  const byId = useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels]);

  const createLabel = useCallback(async (rawName: string, color: string): Promise<Label> => {
    const name = normalizeLabelName(rawName);
    const existing = (qc.getQueryData<Label[]>(LABELS_KEY) ?? []).find((l) => sameLabelName(l.name, name));
    if (existing) return existing;
    const { data, error } = await labelsTable().insert({ name, color }).select("id, name, color").single();
    if (error) {
      // Someone else created it a moment ago: reuse theirs.
      if (error.code === "23505") {
        const fresh = await fetchLabels();
        qc.setQueryData(LABELS_KEY, fresh);
        const match = fresh.find((l) => sameLabelName(l.name, name));
        if (match) return match;
      }
      throw new Error(error.message);
    }
    const created = data as Label;
    qc.setQueryData<Label[]>(LABELS_KEY, (prev) =>
      [...(prev ?? []), created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }, [qc]);

  const updateLabel = useCallback(async (id: string, patch: { name?: string; color?: string }) => {
    const body = { ...patch, ...(patch.name !== undefined ? { name: normalizeLabelName(patch.name) } : {}) };
    const { error } = await labelsTable().update(body).eq("id", id);
    if (error) throw new Error(error.code === "23505" ? "A label with that name already exists" : error.message);
    await qc.invalidateQueries({ queryKey: LABELS_KEY });
  }, [qc]);

  const deleteLabel = useCallback(async (id: string) => {
    const { error } = await labelsTable().delete().eq("id", id);
    if (error) throw new Error(error.message);
    qc.setQueryData<Label[]>(LABELS_KEY, (prev) => (prev ?? []).filter((l) => l.id !== id));
  }, [qc]);

  return { labels, byId, loading: query.isPending, createLabel, updateLabel, deleteLabel };
}

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface DirectoryMember {
  id: string;
  name: string;
  avatar_color: string;
}

/** Everyone in the team (inactive included) so ids on ticket rows can be shown as people. */
export function useTeamDirectory(enabled = true): Map<string, DirectoryMember> {
  const { data } = useQuery({
    queryKey: ["teamDirectory"],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<DirectoryMember[]> => {
      const { data, error } = await supabase.from("team_members").select("id, name, avatar_color");
      if (error) throw new Error(error.message);
      return (data ?? []) as DirectoryMember[];
    },
  });
  return useMemo(() => new Map((data ?? []).map((m) => [m.id, m])), [data]);
}

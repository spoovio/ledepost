import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { suggestPublicProfile, type PublicProfile } from "@/lib/publicProfile";

/**
 * The signed-in reader's public profile. When they don't have one yet,
 * `suggestion` holds a name and username based on their account name.
 */
export function usePublicProfile() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["public-profile", user?.id],
    enabled: !!user,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data: row } = await supabase
        .from("public_profiles")
        .select("user_id, username, display_name, bio, is_public")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (row) return { profile: row as PublicProfile, suggestion: null };
      const { data: p } = await supabase.from("profiles").select("full_name").eq("user_id", user!.id).maybeSingle();
      return { profile: null, suggestion: suggestPublicProfile(p?.full_name, user!.email) };
    },
  });

  const setProfile = useCallback(
    (profile: PublicProfile) => qc.setQueryData(["public-profile", user?.id], { profile, suggestion: null }),
    [qc, user?.id],
  );

  return { profile: data?.profile ?? null, suggestion: data?.suggestion ?? null, isLoading, setProfile };
}

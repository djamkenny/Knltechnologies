import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyWorkspace } from "@/lib/onboarding.functions";
import { allEngineFeatures, limitsFor } from "@/lib/plans";

/** Plan, features, limits and usage for the signed-in workspace. */
export function useWorkspace() {
  const fetchWorkspace = useServerFn(getMyWorkspace);
  const { data, isLoading } = useQuery({
    queryKey: ["my-workspace"],
    queryFn: () => fetchWorkspace(),
    staleTime: 60_000,
    retry: false,
  });

  return {
    workspace: data ?? null,
    loading: isLoading,
    // Until the workspace answers, assume full access so nothing flashes locked.
    features: data?.features ?? allEngineFeatures,
    limits: data?.limits ?? limitsFor(null, true),
    usage: data?.usage ?? {},
    plan: data?.partner?.plan ?? "engine",
  };
}

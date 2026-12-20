import { QueryClient, useQueries } from "@tanstack/react-query";
import type { Inventory, Lab, Persona, Session } from "../shared/contracts";

export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
});

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api" + path, { ...init, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      body?.error ?? "Unable to reach the workspace.",
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const localDemo = import.meta.env.DEV && __SLAIMS_LOCAL_DEMO__;

export function openDemo(persona: Persona) {
  if (!localDemo) throw new Error("Sign-in unavailable.");
  return request<Session>("/demo/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ persona }),
  });
}

export async function readSession() {
  try {
    return await request<Session>("/session");
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (!localDemo) return null;
    const health = await request<{ demo: boolean }>("/health");
    if (!health.demo) return null;
    // Only the first local visit starts a sample session. Never replace a lost session.
    if (sessionStorage.getItem("demo-started")) return null;
    const session = await openDemo("stores");
    sessionStorage.setItem("demo-started", "yes");
    return session;
  }
}

export function useInventory(session: Session, labs: Lab[]) {
  const queries = useQueries({
    queries: labs.map((lab) => ({
      queryKey: ["inventory", session.college.id, session.user.id, lab.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        request<Inventory>(`/labs/${encodeURIComponent(lab.id)}/inventory`, {
          signal,
        }),
    })),
  });
  return {
    pending: queries.some((q) => q.isPending),
    error: queries.find((q) => q.error)?.error,
    retry: () => queries.forEach((q) => void q.refetch()),
    assets: queries.flatMap(
      (q, index) =>
        q.data?.assets.map((asset) => ({ ...asset, lab: labs[index] })) ?? [],
    ),
  };
}

export type Equipment = ReturnType<typeof useInventory>["assets"][number];

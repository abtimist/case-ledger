import { useEffect, useState } from "react";

export interface Ticket {
  id: string;
  title: string;
  priority: "P1" | "P2" | "P3";
  account: string;
  origin: "local" | "demo";
}
export interface Evidence {
  id: string;
  title: string;
  trace: string;
  occurred_at: string;
  source: "API" | "Ticket" | "Gateway" | "Worker" | "Payments" | "Log" | "Note";
  detail: string;
}
export type Stance = "Leans yes" | "Leans no" | "Unclear";
export interface Lead {
  id: number;
  question: string;
  status: "Open" | "Mixed evidence" | Stance;
}
export interface Finding {
  review: { lead_id: number; stance: Stance } | null;
  id: number;
  kind: "Observation" | "Hypothesis";
  note: string;
  next_step: string;
  event_ids: string[];
}
export interface Case extends Ticket {
  summary: string;
  events: Evidence[];
  leads: Lead[];
  findings: Finding[];
}

export const endpoint = (id: string) => "/api/cases/" + encodeURIComponent(id);

export function useResource<T>(url: string | null) {
  const [response, setResponse] = useState<{
    url: string;
    data?: T;
    error?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch(url, { signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!signal.aborted) setResponse({ url, data });
      })
      .catch(() => {
        if (!signal.aborted) setResponse({ url, error: true });
      });
    return () => controller.abort();
  }, [url, attempt]);
  return {
    data: response?.url === url ? response.data : undefined,
    failed: response?.url === url && response.error,
    retry: () => {
      setResponse(undefined);
      setAttempt((a) => a + 1);
    },
    replace: (data: T) => {
      if (url) setResponse({ url, data });
    },
  };
}

export async function download(id: string) {
  const response = await fetch(endpoint(id) + "/handoff.md");
  if (!response.ok) throw Error();
  const file = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = file;
  link.download = id + "-handoff.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(file), 30000);
}

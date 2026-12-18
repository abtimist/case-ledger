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
  corrections: { id: number; recorded_at: string; note: string }[];
}
export type Stance = "Leans yes" | "Leans no" | "Unclear";
export interface Lead {
  id: number;
  question: string;
  status: "Open" | "Mixed evidence" | Stance;
  corrected_event_ids: string[];
}
export interface Finding {
  review: { lead_id: number; stance: Stance } | null;
  id: number;
  recorded_at: string;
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

type TraceResult = {
  query: string;
  counts: Record<string, number>;
  failed?: boolean;
};

export function useTraceMatches(query: string) {
  const trace = /^[A-Za-z0-9._-]{1,64}$/.test(query) ? query : "";
  const [result, setResult] = useState<TraceResult>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setResult(undefined);
    if (!trace) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/trace-matches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ trace }),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8000),
          ]),
          cache: "no-store",
        });
        if (!response.ok) throw Error();
        const counts = await response.json();
        if (!controller.signal.aborted) setResult({ query: trace, counts });
      } catch {
        if (!controller.signal.aborted)
          setResult({ query: trace, counts: {}, failed: true });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trace, attempt]);
  const current = result?.query === trace ? result : undefined;
  return {
    counts: current?.counts ?? {},
    pending: !!trace && !current,
    failed: current?.failed,
    retry: () => setAttempt((n) => n + 1),
  };
}

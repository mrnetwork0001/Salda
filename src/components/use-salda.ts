"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SenderView } from "@/lib/types";
import { deviceHeaders } from "./device-key";

export interface ActResult {
  ok: boolean;
  error?: string;
  result?: unknown;
}

/** Loads the sender's state, keeps it fresh, and sends actions to the API. */
export function useSalda(withInspector: boolean) {
  const [state, setState] = useState<SenderView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);
  const busyRef = useRef(false);

  const notify = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const dripActive = state?.drips.some((d) => d.status === "ACTIVE") ?? false;

  useEffect(() => {
    let stopped = false;
    async function load() {
      // An action's response already carries fresh state; do not race it.
      if (busyRef.current) return;
      try {
        const res = await fetch(`/api/salda${withInspector ? "?inspector=1" : ""}`, {
          cache: "no-store",
          headers: deviceHeaders(),
        });
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const next = (await res.json()) as SenderView;
        if (!stopped && !busyRef.current) {
          setState(next);
          setLoadError(null);
        }
      } catch (err) {
        if (!stopped) setLoadError(err instanceof Error ? err.message : "Cannot reach Salda");
      }
    }
    void load();
    const timer = setInterval(load, dripActive ? 900 : 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [withInspector, dripActive]);

  const act = useCallback(
    async (payload: Record<string, unknown>, label = "Working"): Promise<ActResult> => {
      if (busyRef.current) return { ok: false, error: "Another action is still running" };
      busyRef.current = true;
      setBusy(label);
      try {
        const res = await fetch(`/api/salda${withInspector ? "?inspector=1" : ""}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...deviceHeaders() },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as ActResult & { state?: SenderView };
        if (data.state) setState(data.state);
        if (!data.ok) setToast({ message: data.error || "Something went wrong", tone: "error" });
        return data;
      } catch {
        const error = "Cannot reach Salda. Check your connection and try again.";
        setToast({ message: error, tone: "error" });
        return { ok: false, error };
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    },
    [withInspector]
  );

  return { state, loadError, busy, act, toast, notify };
}

export type Salda = ReturnType<typeof useSalda>;

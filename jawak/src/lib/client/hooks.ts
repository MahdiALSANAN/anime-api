"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Outlook } from "@/lib/outlook";

// ------------------------------------------------------------------ clock
let nowMs = 0;
const clockListeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
function subscribeClock(cb: () => void) {
  clockListeners.add(cb);
  if (!timer) {
    nowMs = Date.now();
    timer = setInterval(() => {
      nowMs = Date.now();
      clockListeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    clockListeners.delete(cb);
    if (!clockListeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Current time (ms), refreshed every 30s. `null` during server render/hydration. */
export function useNow(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => nowMs || (nowMs = Date.now()),
    () => null,
  );
}

// ------------------------------------------------------------------ outlook
type OutlookState =
  | { status: "idle" | "loading"; outlook: Outlook | null; error: null }
  | { status: "ready"; outlook: Outlook; error: null }
  | { status: "error"; outlook: Outlook | null; error: string };

const REFRESH_MS = 15 * 60 * 1000;

/**
 * Live outlook for a point. Refreshes every 15 minutes only while the tab is visible
 * (the server caches the provider response, so refreshes are cheap and API-friendly).
 */
export function useOutlook(point: { lat: number; lon: number } | null | undefined, initial?: Outlook | null) {
  const [state, setState] = useState<OutlookState>(initial ? { status: "ready", outlook: initial, error: null } : { status: "idle", outlook: null, error: null });
  // Server-rendered data counts as fetched when the provider data was fetched.
  const lastFetch = useRef(initial ? initial.forecast.meta.fetchedAt : 0);
  const key = point ? `${point.lat.toFixed(3)},${point.lon.toFixed(3)}` : null;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!point) return;
      setState((s) => ({ status: "loading", outlook: s.outlook, error: null }));
      try {
        const res = await fetch(`/api/outlook?lat=${point.lat.toFixed(4)}&lon=${point.lon.toFixed(4)}`, { signal });
        const json = (await res.json()) as { ok: boolean; outlook?: Outlook; error?: string };
        lastFetch.current = Date.now();
        if (json.ok && json.outlook) setState({ status: "ready", outlook: json.outlook, error: null });
        else setState((s) => ({ status: "error", outlook: s.outlook, error: json.error ?? "تعذر جلب بيانات الطقس" }));
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setState((s) => ({ status: "error", outlook: s.outlook, error: "تعذر الاتصال بالخادم. تحقق من الاتصال بالإنترنت." }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    if (!initial || Date.now() - lastFetch.current > REFRESH_MS) void load(ctrl.signal);
    const tick = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetch.current >= REFRESH_MS) void load();
    };
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      ctrl.abort();
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, load]);

  return { ...state, refresh: () => load() };
}

/** Generic JSON fetch hook for client sections (places, details…). */
export function useJson<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string | null; loading: boolean }>({ url: null, data: null, error: null, loading: false });
  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    (async () => {
      setState({ url, data: null, error: null, loading: true });
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        const json = (await res.json()) as T & { ok?: boolean; error?: string };
        if (res.ok && json.ok !== false) setState({ url, data: json, error: null, loading: false });
        else setState({ url, data: json, error: json.error ?? "حدث خطأ غير متوقع", loading: false });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState({ url, data: null, error: "تعذر الاتصال بالخادم", loading: false });
      }
    })();
    return () => ctrl.abort();
  }, [url]);
  const stale = state.url !== url;
  return { data: stale ? null : state.data, error: stale ? null : state.error, loading: Boolean(url) && (stale || state.loading) };
}

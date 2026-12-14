"use client";
import { useSyncExternalStore } from "react";

/**
 * Tiny localStorage-backed store usable with useSyncExternalStore.
 * Server render and hydration see `undefined` ("not loaded yet") so markup always matches.
 */
export function createLocalStore<T>(key: string, parse: (raw: unknown) => T | null) {
  let cache: T | null | undefined;
  const listeners = new Set<() => void>();

  const read = (): T | null => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? parse(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  };

  const emit = () => listeners.forEach((l) => l());

  const store = {
    get(): T | null {
      if (cache === undefined) cache = typeof window === "undefined" ? null : read();
      return cache;
    },
    set(value: T | null, persisted: T | null = value) {
      cache = value;
      try {
        if (persisted == null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, JSON.stringify(persisted));
      } catch {}
      emit();
    },
    subscribe(cb: () => void) {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) {
          cache = read();
          emit();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
  return store;
}

export function useLocalStore<T>(store: ReturnType<typeof createLocalStore<T>>): T | null | undefined {
  return useSyncExternalStore(store.subscribe, store.get, () => undefined);
}

"use client";
import { z } from "zod";
import { createLocalStore, useLocalStore } from "@/lib/client/local-store";
import { getBrowserSupabase } from "@/lib/supabase/client";

/**
 * Saved trips keep only the user's INPUT (cities, dates, type…). The plan itself is rebuilt
 * from live weather and places when opened, so no third-party place content is stored.
 */
export const tripInputSchema = z.object({
  origin: z.string().regex(/^[a-z]+\/[a-z0-9-]+$/),
  destination: z.string().regex(/^[a-z]+\/[a-z0-9-]+$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationType: z.enum(["day", "weekend", "multi"]),
  days: z.number().int().min(1).max(7),
  tripType: z.enum(["beach", "nature", "family", "entertainment", "culture", "shopping", "food", "camping"]),
  people: z.number().int().min(1).max(50),
  budget: z.enum(["any", "low", "medium", "high"]),
});
export type SavedTripInput = z.infer<typeof tripInputSchema>;
const saved = z.object({ id: z.string(), title: z.string().max(120), input: tripInputSchema, savedAt: z.number() });
export type SavedTrip = z.infer<typeof saved>;

export const tripsStore = createLocalStore<SavedTrip[]>("jawak.trips.v1", (raw) => {
  const r = z.array(saved).max(100).safeParse(raw);
  return r.success ? r.data : null;
});

export function useSavedTrips() {
  return useLocalStore(tripsStore);
}

export async function saveTrip(title: string, input: SavedTripInput) {
  const id = crypto.randomUUID();
  tripsStore.set([{ id, title, input, savedAt: Date.now() }, ...(tripsStore.get() ?? [])]);
  const sb = getBrowserSupabase();
  if (!sb) return id;
  const { data } = await sb.auth.getUser();
  if (data.user) {
    await sb.from("trips").insert({
      id,
      user_id: data.user.id,
      title,
      origin_city_key: input.origin,
      destination_city_key: input.destination,
      start_date: input.date,
      start_time: input.startTime,
      duration_type: input.durationType,
      days: input.days,
      trip_type: input.tripType,
      people: input.people,
      budget: input.budget,
    });
  }
  return id;
}

export async function deleteTrip(id: string) {
  tripsStore.set((tripsStore.get() ?? []).filter((t) => t.id !== id));
  const sb = getBrowserSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (data.user) await sb.from("trips").delete().match({ id, user_id: data.user.id });
}

/** Encode a trip input in the /plan URL so a saved trip re-opens with live data. */
export function planHref(input: SavedTripInput) {
  const p = new URLSearchParams(Object.entries(input).map(([k, v]) => [k, String(v)]));
  return `/plan?${p}`;
}

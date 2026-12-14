"use client";
import { z } from "zod";
import { createLocalStore, useLocalStore } from "@/lib/client/local-store";
import { getBrowserSupabase } from "@/lib/supabase/client";

/**
 * Favourites work without an account (stored on the device). When signed in, they are also
 * synced to Supabase `user_favorites`. For Google places only the place ID is stored
 * (Google's terms allow caching place IDs); names are fetched live when displayed.
 */
const fav = z.object({
  kind: z.enum(["place", "city", "activity"]),
  ref: z.string().max(320),
  category: z.string().optional(),
  /** Only for OSM places / cities (open data). Never set for Google places. */
  name: z.string().max(200).optional(),
  savedAt: z.number(),
});
export type Favorite = z.infer<typeof fav>;

export const favoritesStore = createLocalStore<Favorite[]>("jawak.favorites.v1", (raw) => {
  const r = z.array(fav).max(500).safeParse(raw);
  return r.success ? r.data : null;
});

export function useFavorites() {
  return useLocalStore(favoritesStore);
}

export function isFavorite(list: Favorite[] | null | undefined, kind: Favorite["kind"], ref: string) {
  return Boolean(list?.some((f) => f.kind === kind && f.ref === ref));
}

async function syncRemote(op: "add" | "remove", f: Omit<Favorite, "savedAt">) {
  const sb = getBrowserSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  if (op === "add") {
    await sb.from("user_favorites").upsert(
      { user_id: data.user.id, kind: f.kind, ref: f.ref, category: f.category ?? null, osm_name: /^(osm|geo):/.test(f.ref) ? (f.name ?? null) : null },
      { onConflict: "user_id,kind,ref", ignoreDuplicates: true },
    );
  } else {
    await sb.from("user_favorites").delete().match({ user_id: data.user.id, kind: f.kind, ref: f.ref });
  }
}

export function toggleFavorite(f: Omit<Favorite, "savedAt">) {
  const list = favoritesStore.get() ?? [];
  const safe = { ...f, name: f.ref.startsWith("g:") ? undefined : f.name };
  if (isFavorite(list, f.kind, f.ref)) {
    favoritesStore.set(list.filter((x) => !(x.kind === f.kind && x.ref === f.ref)));
    void syncRemote("remove", safe);
    return false;
  }
  favoritesStore.set([{ ...safe, savedAt: Date.now() }, ...list]);
  void syncRemote("add", safe);
  return true;
}

/** After sign-in: merge device favourites with the account's. */
export async function mergeRemoteFavorites() {
  const sb = getBrowserSupabase();
  if (!sb) return;
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return;
  const local = favoritesStore.get() ?? [];
  const { data } = await sb.from("user_favorites").select("kind, ref, category, osm_name, created_at").limit(500);
  const remote: Favorite[] = (data ?? []).map((r) => ({
    kind: r.kind,
    ref: r.ref,
    category: r.category ?? undefined,
    name: r.osm_name ?? undefined,
    savedAt: Date.parse(r.created_at),
  }));
  const merged = [...local];
  for (const r of remote) if (!isFavorite(merged, r.kind, r.ref)) merged.push(r);
  favoritesStore.set(merged);
  const missing = local.filter((l) => !remote.some((r) => r.kind === l.kind && r.ref === l.ref));
  if (missing.length) {
    await sb.from("user_favorites").upsert(
      missing.map((m) => ({ user_id: u.user!.id, kind: m.kind, ref: m.ref, category: m.category ?? null, osm_name: /^(osm|geo):/.test(m.ref) ? (m.name ?? null) : null })),
      { onConflict: "user_id,kind,ref", ignoreDuplicates: true },
    );
  }
}

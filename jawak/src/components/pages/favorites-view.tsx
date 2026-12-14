"use client";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { toggleFavorite, useFavorites, type Favorite } from "@/components/favorites/favorites-store";
import { PlaceCard, PlaceCardSkeleton } from "@/components/places/place-card";
import { Card, EmptyState, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { useJson } from "@/lib/client/hooks";
import { getCityByKey } from "@/lib/geo/data";
import { cityPath } from "@/lib/geo/urls";
import type { PlaceDetails } from "@/lib/places/types";

/** Google places are stored as IDs only; their details are fetched live. */
function FavoritePlace({ fav }: { fav: Favorite }) {
  const { data, loading, error } = useJson<{ ok: boolean; place?: PlaceDetails }>(`/api/places/details?id=${encodeURIComponent(fav.ref)}`);
  if (loading) return <PlaceCardSkeleton />;
  if (error || !data?.place) {
    return (
      <Card className="flex items-center justify-between p-4 text-sm">
        <span className="text-muted">{fav.name ?? "مكان محفوظ"} — تعذر تحميل التفاصيل</span>
        <button onClick={() => toggleFavorite({ kind: "place", ref: fav.ref })} aria-label="إزالة" className="text-muted hover:text-rose-600">
          <Trash2 className="size-4" />
        </button>
      </Card>
    );
  }
  return <PlaceCard place={{ ...data.place, category: data.place.category ?? fav.category }} />;
}

export function FavoritesView() {
  const list = useFavorites();
  if (list === undefined) return <Skeleton className="h-40" />;
  const places = (list ?? []).filter((f) => f.kind === "place");
  const cities = (list ?? []).filter((f) => f.kind === "city");
  if (!places.length && !cities.length) {
    return (
      <EmptyState icon="Heart" title="لا توجد عناصر محفوظة بعد">
        اضغط على رمز القلب في بطاقة أي مكان أو صفحة مدينة لحفظه هنا. تُحفظ المفضلة على جهازك، وتُزامَن مع حسابك إذا سجلت الدخول.
      </EmptyState>
    );
  }
  return (
    <div className="space-y-10">
      {cities.length > 0 && (
        <section>
          <SectionHeader title="المدن" icon="MapPin" />
          <div className="flex flex-wrap gap-2">
            {cities.map((f) => {
              const c = getCityByKey(f.ref);
              return c ? (
                <Link key={f.ref} href={cityPath(c)} className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink hover:border-sky-300">
                  {c.nameAr}
                </Link>
              ) : null;
            })}
          </div>
        </section>
      )}
      {places.length > 0 && (
        <section>
          <SectionHeader title="الأماكن" icon="Heart" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {places.map((f) => (
              <FavoritePlace key={f.ref} fav={f} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

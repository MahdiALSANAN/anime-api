"use client";
import clsx from "clsx";
import { Heart } from "lucide-react";
import { isFavorite, toggleFavorite, useFavorites, type Favorite } from "@/components/favorites/favorites-store";

export function FavoriteButton({ kind, refId, name, category, className }: { kind: Favorite["kind"]; refId: string; name?: string; category?: string; className?: string }) {
  const list = useFavorites();
  const on = isFavorite(list, kind, refId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite({ kind, ref: refId, name, category });
      }}
      aria-pressed={on}
      aria-label={on ? "إزالة من المفضلة" : "حفظ في المفضلة"}
      title={on ? "إزالة من المفضلة" : "حفظ في المفضلة"}
      className={clsx("grid size-9 place-items-center rounded-full bg-surface/90 shadow-sm backdrop-blur transition-colors hover:bg-surface", className)}
    >
      <Heart className={clsx("size-[18px]", on ? "fill-coral-500 text-coral-500" : "text-ink")} />
    </button>
  );
}

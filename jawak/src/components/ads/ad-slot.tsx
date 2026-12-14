"use client";
import { useEffect, useRef } from "react";
import { useConsent } from "@/components/consent/consent";

/**
 * Ad placements are defined here (not inside content components) so positions can be moved
 * or disabled centrally. Slot IDs come from env vars set after AdSense approval.
 * Policy: clearly labelled "إعلان", never overlaps content, no pop-ups, no "click" prompts.
 */
export const AD_SLOTS = {
  "after-weather": process.env.NEXT_PUBLIC_ADSENSE_SLOT_AFTER_WEATHER,
  "between-places": process.env.NEXT_PUBLIC_ADSENSE_SLOT_BETWEEN_PLACES,
  "city-page": process.env.NEXT_PUBLIC_ADSENSE_SLOT_CITY_PAGE,
  "category-page": process.env.NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY_PAGE,
  "article-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE_BOTTOM,
} as const;

export type AdSlotKey = keyof typeof AD_SLOTS;

export function AdSlot({ slot, className }: { slot: AdSlotKey; className?: string }) {
  const consent = useConsent();
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const slotId = AD_SLOTS[slot];
  const pushed = useRef(false);
  const enabled = Boolean(client && slotId && consent?.ads);

  useEffect(() => {
    if (!enabled || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {}
  }, [enabled]);

  if (!enabled) {
    // Development aid only: show where slots are, never fake ads.
    if (process.env.NEXT_PUBLIC_SHOW_AD_PLACEHOLDERS === "1") {
      return (
        <div className={`my-6 grid h-24 place-items-center rounded-2xl border border-dashed border-line text-xs text-muted ${className ?? ""}`}>
          موضع إعلان: {slot}
        </div>
      );
    }
    return null;
  }

  return (
    <aside className={`my-8 ${className ?? ""}`} aria-label="إعلان">
      <p className="mb-1 text-center text-[11px] text-muted">إعلان</p>
      <ins
        className="adsbygoogle block min-h-[100px] overflow-hidden rounded-2xl"
        data-ad-client={client}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}

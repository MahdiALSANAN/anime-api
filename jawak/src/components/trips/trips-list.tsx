"use client";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { deleteTrip, planHref, useSavedTrips } from "./trips-store";

export function TripsList() {
  const trips = useSavedTrips();
  if (trips === undefined) return <Skeleton className="h-32" />;
  if (!trips?.length) {
    return <EmptyState icon="Route" title="لا توجد رحلات محفوظة">خطط رحلة واحفظها لتعود إليها لاحقاً. تُحدَّث الخطة بالطقس والأماكن الحالية عند فتحها.</EmptyState>;
  }
  return (
    <ul className="space-y-3">
      {trips.map((t) => (
        <li key={t.id}>
          <Card className="flex items-center justify-between gap-3 p-4">
            <Link href={planHref(t.input)} className="font-semibold text-ink hover:text-sky-600">
              {t.title}
            </Link>
            <button onClick={() => void deleteTrip(t.id)} aria-label="حذف الرحلة" className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-rose-600">
              <Trash2 className="size-4" />
            </button>
          </Card>
        </li>
      ))}
    </ul>
  );
}

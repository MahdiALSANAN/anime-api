"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Button, Notice } from "@/components/ui/primitives";
import { LocationPicker } from "./location-picker";
import { detectLocation, GEO_ERROR_AR, setGpsLocation, setManualLocation, useUserLocation, type GeoErrorCode } from "./location-store";

const OPEN_EVENT = "jawak:open-location";

export function openLocationDialog() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * Location chooser. Opens automatically on the first visit (no saved location) offering
 * "detect automatically" or "choose manually"; the whole site works with manual choice only.
 */
export function LocationDialog() {
  const loc = useUserLocation();
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"choose" | "manual">("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<GeoErrorCode | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const open = () => {
      setMode("choose");
      setError(null);
      ref.current?.showModal();
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  useEffect(() => {
    // First visit: no saved location yet.
    if (loc === null && !dismissed && ref.current && !ref.current.open) ref.current.showModal();
  }, [loc, dismissed]);

  const close = () => {
    setDismissed(true);
    ref.current?.close();
  };

  const auto = async () => {
    setBusy(true);
    setError(null);
    const r = await detectLocation();
    setBusy(false);
    if (r.ok) {
      setGpsLocation(r.location);
      close();
    } else {
      setError(r.code);
      setMode("manual");
    }
  };

  return (
    <dialog
      ref={ref}
      onClose={() => setDismissed(true)}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-line bg-surface p-0 text-ink shadow-[var(--shadow-lift)] backdrop:bg-navy-950/50 backdrop:backdrop-blur-sm"
      aria-labelledby="loc-title"
    >
      <div className="relative p-6">
        <button onClick={close} className="absolute top-4 left-4 rounded-full p-1.5 text-muted hover:bg-surface-2" aria-label="إغلاق">
          <span aria-hidden="true" className="block text-lg leading-none">×</span>
        </button>
        <div className="mb-1 grid size-11 place-items-center rounded-2xl bg-sky-100 text-sky-600 dark:bg-navy-700 dark:text-sky-300">
          <Icon name="MapPin" className="size-5" />
        </div>
        <h2 id="loc-title" className="mt-3 text-lg font-bold">
          وين موقعك؟
        </h2>
        <p className="mt-1 text-sm text-muted">نستخدم موقعك لعرض الطقس والأماكن القريبة منك فعلياً. يمكنك تغييره في أي وقت.</p>

        {error && (
          <Notice tone="warn" icon="AlertTriangle" className="mt-4">
            {GEO_ERROR_AR[error]}
          </Notice>
        )}

        {mode === "choose" ? (
          <div className="mt-5 grid gap-3">
            <Button onClick={auto} disabled={busy}>
              <Icon name="LocateFixed" className="size-4" />
              {busy ? "جارٍ تحديد موقعك…" : "تحديد موقعي تلقائياً"}
            </Button>
            <Button variant="outline" onClick={() => setMode("manual")}>
              <Icon name="List" className="size-4" />
              اختيار الموقع يدوياً
            </Button>
            <p className="text-xs leading-relaxed text-muted">
              عند التحديد التلقائي يطلب المتصفح إذنك. لا نخزن إحداثياتك الدقيقة في خوادمنا؛ يُحفظ على جهازك فقط موقع تقريبي (نحو 1 كم).
            </p>
          </div>
        ) : (
          <div className="mt-5">
            <LocationPicker
              initialCountry={loc?.country}
              initialRegion={loc?.region}
              initialCity={loc?.city}
              onPick={(city) => {
                setManualLocation(city);
                close();
              }}
            />
            <button className="mt-3 text-sm text-sky-600 hover:underline dark:text-sky-300" onClick={auto} disabled={busy}>
              {busy ? "جارٍ تحديد موقعك…" : "أو حدد موقعي تلقائياً"}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}

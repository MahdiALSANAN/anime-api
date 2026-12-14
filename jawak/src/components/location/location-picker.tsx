"use client";
import { useMemo, useState } from "react";
import { COUNTRIES, getCities, getCity, getRegions } from "@/lib/geo/data";
import type { City } from "@/lib/geo/types";
import { Button } from "@/components/ui/primitives";

const selectCls =
  "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-sky-400 focus:outline-none disabled:opacity-50";

/** Country → region → city cascade. Regions and cities come from the geo catalogue. */
export function LocationPicker({ initialCountry, initialRegion, initialCity, onPick, submitLabel = "اعرض الطقس والأماكن" }: {
  initialCountry?: string;
  initialRegion?: string;
  initialCity?: string;
  onPick: (city: City) => void;
  submitLabel?: string;
}) {
  const [country, setCountry] = useState(initialCountry ?? "");
  const [region, setRegion] = useState(initialRegion ?? "");
  const [city, setCity] = useState(initialCity ?? "");

  const regions = useMemo(() => (country ? getRegions(country).filter((r) => getCities(country, r.slug).length) : []), [country]);
  const cities = useMemo(() => (country && region ? getCities(country, region) : []), [country, region]);
  const selected = country && city ? getCity(country, city) : undefined;

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected) onPick(selected);
      }}
    >
      <label className="grid gap-1 text-sm">
        <span className="font-medium text-muted">الدولة</span>
        <select
          className={selectCls}
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setRegion("");
            setCity("");
          }}
          aria-label="الدولة"
        >
          <option value="">اختر الدولة</option>
          {COUNTRIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.nameAr}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium text-muted">المنطقة / المحافظة</span>
        <select
          className={selectCls}
          value={region}
          disabled={!country}
          onChange={(e) => {
            setRegion(e.target.value);
            const list = getCities(country, e.target.value);
            setCity(list.length === 1 ? list[0].slug : "");
          }}
          aria-label="المنطقة"
        >
          <option value="">اختر المنطقة</option>
          {regions.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.nameAr}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium text-muted">المدينة</span>
        <select className={selectCls} value={city} disabled={!region} onChange={(e) => setCity(e.target.value)} aria-label="المدينة">
          <option value="">اختر المدينة</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.nameAr}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" disabled={!selected} className="mt-1">
        {submitLabel}
      </Button>
    </form>
  );
}

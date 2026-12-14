"use client";
import clsx from "clsx";
import type { ReactNode } from "react";
import { COUNTRIES, getCities } from "@/lib/geo/data";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30";

export function CitySelect({ value, onChange, id, placeholder }: { value: string; onChange: (key: string) => void; id?: string; placeholder?: string }) {
  return (
    <select id={id} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {COUNTRIES.map((c) => (
        <optgroup key={c.slug} label={c.nameAr}>
          {getCities(c.slug)
            .sort((a, b) => a.nameAr.localeCompare(b.nameAr, "ar"))
            .map((city) => (
              <option key={city.slug} value={`${c.slug}/${city.slug}`}>
                {city.nameAr}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "rounded-xl border px-3 py-2 text-sm transition-colors",
            o.value === value ? "border-sky-500 bg-sky-50 font-semibold text-sky-700 dark:bg-navy-700 dark:text-sky-200" : "border-line bg-surface text-ink hover:bg-surface-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

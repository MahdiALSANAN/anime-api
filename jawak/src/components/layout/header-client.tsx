"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { getCity } from "@/lib/geo/data";
import { suggest } from "@/lib/search/parse";
import { useFavorites } from "@/components/favorites/favorites-store";
import { openLocationDialog } from "@/components/location/location-dialog";
import { useUserLocation } from "@/components/location/location-store";
import { Icon } from "@/components/ui/icon";

export function LocationButton({ compact = false }: { compact?: boolean }) {
  const loc = useUserLocation();
  const city = loc ? getCity(loc.country, loc.city) : undefined;
  const label = loc === undefined ? "…" : loc ? (loc.label ?? city?.nameAr ?? "موقعي") : "اختر موقعك";
  return (
    <button
      onClick={openLocationDialog}
      className="flex max-w-[11rem] items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink hover:border-sky-300"
      aria-label={`الموقع الحالي: ${label}. اضغط للتغيير`}
    >
      <Icon name={loc?.source === "gps" ? "LocateFixed" : "MapPin"} className="size-4 shrink-0 text-sky-500" />
      <span className="truncate">{label}</span>
      {!compact && <Icon name="ChevronDown" className="size-3.5 shrink-0 text-muted" />}
    </button>
  );
}

export function SearchBox({ autoFocus = false, size = "md", placeholder = "ابحث: كافيهات قريبة مني، شواطئ الخبر…" }: { autoFocus?: boolean; size?: "md" | "lg"; placeholder?: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const items = q.trim().length >= 2 ? suggest(q) : [];

  const go = (query: string) => {
    const v = query.trim();
    if (v.length < 2) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(v)}`);
  };

  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        go(active >= 0 && items[active] ? items[active].query : q);
      }}
    >
      <Icon name="Search" className={`pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted ${size === "lg" ? "size-5" : "size-4"}`} />
      <input
        type="search"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setActive((a) => Math.min(items.length - 1, a + 1));
          if (e.key === "ArrowUp") setActive((a) => Math.max(-1, a - 1));
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        aria-label="البحث"
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        className={`w-full rounded-2xl border border-line bg-surface pr-10 pl-4 text-ink placeholder:text-muted focus:border-sky-400 focus:outline-none ${size === "lg" ? "py-4 text-base shadow-[var(--shadow-soft)]" : "py-2 text-sm"}`}
      />
      {open && items.length > 0 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-[var(--shadow-lift)]">
          {items.map((s, i) => (
            <li key={s.query} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(s.query)}
                className={`flex w-full items-center gap-2 px-4 py-2.5 text-right text-sm ${i === active ? "bg-surface-2" : "hover:bg-surface-2"}`}
              >
                <Icon name="Search" className="size-3.5 text-muted" />
                {s.labelAr}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function ThemeToggle() {
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("jawak.theme", dark ? "dark" : "light");
    } catch {}
  };
  return (
    <button onClick={toggle} className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="تبديل الوضع الليلي">
      <Icon name="Moon" className="size-5 dark:hidden" />
      <Icon name="Sun" className="hidden size-5 dark:block" />
    </button>
  );
}

export function LanguageMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", onDoc);
    return () => {
      document.removeEventListener("click", onDoc);
      setOpen(false);
    };
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="اللغة" aria-expanded={open}>
        <Icon name="Globe" className="size-5" />
      </button>
      {open && (
        <div className="absolute left-0 z-40 mt-2 w-44 rounded-2xl border border-line bg-surface p-1 text-sm shadow-[var(--shadow-lift)]">
          <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 font-medium">
            العربية <Icon name="Check" className="size-4 text-teal-500" />
          </div>
          <div className="flex items-center justify-between px-3 py-2 text-muted" aria-disabled="true">
            English <span className="text-[11px]">قريباً</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function FavoritesLink() {
  const favs = useFavorites();
  const n = favs?.length ?? 0;
  return (
    <Link href="/favorites" className="relative rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label={`المفضلة (${n})`}>
      <Icon name="Heart" className="size-5" />
      {n > 0 && <span className="num absolute -top-0.5 -left-0.5 grid min-w-4 place-items-center rounded-full bg-coral-500 px-1 text-[10px] font-bold text-white">{n}</span>}
    </Link>
  );
}

const NAV = [
  { href: "/weather", label: "الطقس", icon: "CloudSun" },
  { href: "/best-time", label: "أفضل وقت للخروج", icon: "Clock" },
  { href: "/places", label: "اكتشف الأماكن", icon: "Compass" },
  { href: "/map", label: "الخريطة", icon: "Map" },
  { href: "/suggest", label: "اقترح لي طلعة", icon: "Sparkles" },
  { href: "/plan", label: "خطط طلعتك", icon: "Route" },
];

export function MainNav() {
  return (
    <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 lg:flex">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className="rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink">
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileMenu() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button onClick={() => ref.current?.showModal()} className="rounded-full p-2 text-muted hover:bg-surface-2 lg:hidden" aria-label="القائمة">
        <Icon name="List" className="size-5" />
      </button>
      <dialog ref={ref} className="m-0 mr-0 ml-auto h-dvh max-h-none w-[min(20rem,85vw)] border-0 bg-surface p-0 text-ink backdrop:bg-navy-950/40" aria-label="القائمة">
        <div className="flex h-full flex-col p-5">
          <button onClick={() => ref.current?.close()} className="mb-4 self-end rounded-full p-2 text-muted hover:bg-surface-2" aria-label="إغلاق">
            ×
          </button>
          <nav className="grid gap-1">
            {[...NAV, { href: "/favorites", label: "المفضلة", icon: "Heart" }, { href: "/trips", label: "رحلاتي", icon: "Calendar" }, { href: "/account", label: "حسابي", icon: "Settings" }].map((n) => (
              <Link key={n.href} href={n.href} onClick={() => ref.current?.close()} className="flex items-center gap-3 rounded-xl px-3 py-3 font-medium hover:bg-surface-2">
                <Icon name={n.icon} className="size-5 text-sky-500" />
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </dialog>
    </>
  );
}

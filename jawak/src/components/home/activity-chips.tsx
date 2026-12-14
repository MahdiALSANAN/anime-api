import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ACTIVITY_CHIPS } from "@/lib/places/categories";

/** «اكتشف حسب نشاطك» */
export function ActivityChips() {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
      {ACTIVITY_CHIPS.map((c) => (
        <Link
          key={c.slug}
          href={c.href}
          className="group flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface px-2 py-3 text-center transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[var(--shadow-soft)]"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-100 dark:bg-navy-700 dark:text-sky-300">
            <Icon name={c.icon} className="size-5" />
          </span>
          <span className="text-sm font-medium text-ink">{c.labelAr}</span>
        </Link>
      ))}
    </div>
  );
}

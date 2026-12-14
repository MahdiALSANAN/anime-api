import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { breadcrumbLd, JsonLd } from "./json-ld";

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  const all = [{ name: "الرئيسية", path: "/" }, ...items];
  return (
    <>
      <nav aria-label="مسار التنقل" className="mb-4 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          {all.map((it, i) => (
            <li key={it.path} className="flex items-center gap-1">
              {i > 0 && <ChevronLeft className="size-3.5" aria-hidden="true" />}
              {i === all.length - 1 ? (
                <span aria-current="page" className="text-ink">
                  {it.name}
                </span>
              ) : (
                <Link href={it.path} className="hover:text-ink hover:underline">
                  {it.name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbLd(all)} />
    </>
  );
}

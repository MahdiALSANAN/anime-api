import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { Icon } from "@/components/ui/icon";
import { Card, Container } from "@/components/ui/primitives";
import { getCategory, GROUPS } from "@/lib/places/categories";

export const metadata: Metadata = {
  title: "اكتشف الأماكن — كافيهات وشواطئ وحدائق وترفيه",
  description: "اكتشف أماكن حقيقية قريبة منك في الخليج: مطاعم وكافيهات، شواطئ وحدائق، ترفيه، أماكن عائلية، إقامة، تسوق، ومعالم سياحية وثقافية.",
  alternates: { canonical: "/places" },
};

export default function PlacesHub() {
  return (
    <Container className="py-6 sm:py-8">
      <Breadcrumbs items={[{ name: "اكتشف الأماكن", path: "/places" }]} />
      <h1 className="mb-1 text-2xl font-bold text-ink sm:text-3xl">اكتشف الأماكن</h1>
      <p className="mb-8 text-sm text-muted">اختر نوع المكان، ونعرض لك أماكن حقيقية حسب المسافة الفعلية من موقعك مع مدى ملاءمتها للطقس.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {GROUPS.map((g) => (
          <Card key={g.slug} className="p-5">
            <Link href={`/places/${g.slug}`} className="group flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-sky-50 text-sky-600 dark:bg-navy-700 dark:text-sky-300">
                <Icon name={g.icon} className="size-5" />
              </span>
              <div>
                <h2 className="font-bold text-ink group-hover:text-sky-600">{g.nameAr}</h2>
                <p className="text-xs text-muted">{g.descriptionAr}</p>
              </div>
            </Link>
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {g.categories.map((slug) => {
                const c = getCategory(slug);
                return c ? (
                  <li key={slug}>
                    <Link href={`/places/${slug}`} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-sm text-ink hover:bg-sky-100 dark:hover:bg-navy-700">
                      <Icon name={c.icon} className="size-3.5" /> {c.nameAr}
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
          </Card>
        ))}
      </div>
    </Container>
  );
}

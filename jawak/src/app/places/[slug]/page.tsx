import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdSlot } from "@/components/ads/ad-slot";
import { PlacesBrowser } from "@/components/pages/places-browser";
import { PlaceCardSkeleton } from "@/components/places/place-card";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { Icon } from "@/components/ui/icon";
import { Container } from "@/components/ui/primitives";
import { CATEGORIES, getCategory, getGroup, GROUPS } from "@/lib/places/categories";

export function generateStaticParams() {
  return [...GROUPS.map((g) => ({ slug: g.slug })), ...CATEGORIES.map((c) => ({ slug: c.slug }))];
}

function resolve(slug: string) {
  const g = getGroup(slug);
  if (g) return { kind: "group" as const, title: g.nameAr, description: g.descriptionAr, icon: g.icon, categories: g.categories, indexable: true };
  const c = getCategory(slug);
  if (c) {
    const parent = GROUPS.find((x) => x.categories.includes(c.slug));
    return { kind: "category" as const, title: c.nameAr, description: c.descriptionAr ?? `${c.nameAr} قريبة منك مع المسافة الفعلية ومدى مناسبة الطقس.`, icon: c.icon, categories: [c.slug], parent, indexable: Boolean(c.landing) || Boolean(parent) };
  }
  return null;
}

export async function generateMetadata({ params }: PageProps<"/places/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) return { title: "الصفحة غير موجودة", robots: { index: false } };
  return {
    title: `${r.title} قريبة منك`,
    description: `${r.description} نتائج حقيقية حسب المسافة من موقعك في السعودية والإمارات والكويت والبحرين وقطر وعُمان.`,
    alternates: { canonical: `/places/${slug}` },
  };
}

async function Header({ params }: Pick<PageProps<"/places/[slug]">, "params">) {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) notFound();
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "اكتشف الأماكن", path: "/places" },
          ...(r.kind === "category" && r.parent ? [{ name: r.parent.nameAr, path: `/places/${r.parent.slug}` }] : []),
          { name: r.title, path: `/places/${slug}` },
        ]}
      />
      <div className="mb-6 flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-navy-700 dark:text-sky-300">
          <Icon name={r.icon} className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{r.title}</h1>
          <p className="text-sm text-muted">{r.description}</p>
        </div>
      </div>
      <Suspense fallback={<Grid />}>
        <PlacesBrowser categories={r.categories} />
      </Suspense>
      {r.kind === "category" && r.parent && (
        <p className="mt-8 text-sm">
          <Link href={`/places/${r.parent.slug}`} className="font-semibold text-sky-600 hover:underline dark:text-sky-300">
            المزيد من {r.parent.nameAr} ←
          </Link>
        </p>
      )}
    </>
  );
}

function Grid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <PlaceCardSkeleton key={i} />
      ))}
    </div>
  );
}

export default function PlacesCategoryPage(props: PageProps<"/places/[slug]">) {
  return (
    <Container className="py-6 sm:py-8">
      <Suspense fallback={<Grid />}>
        <Header params={props.params} />
      </Suspense>
      <AdSlot slot="category-page" className="mt-10" />
    </Container>
  );
}

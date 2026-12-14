import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { Container } from "./primitives";

export function ProsePage({ title, path, updated, children }: { title: string; path: string; updated?: string; children: ReactNode }) {
  return (
    <Container className="max-w-3xl py-6 sm:py-10">
      <Breadcrumbs items={[{ name: title, path }]} />
      <h1 className="text-3xl font-bold text-ink">{title}</h1>
      {updated && <p className="num mt-1 text-sm text-muted">آخر تحديث: {updated}</p>}
      <div className="prose-jawak mt-6 space-y-4 leading-loose text-ink [&_a]:text-sky-600 [&_a]:underline [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ms-5 [&_ul]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </Container>
  );
}

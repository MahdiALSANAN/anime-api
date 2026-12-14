import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchResults } from "@/components/pages/search-results";
import { Container, Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "البحث", robots: { index: false, follow: true } };

export default function SearchPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-4 text-2xl font-bold text-ink">البحث</h1>
      <Suspense fallback={<Skeleton className="h-14 max-w-2xl" />}>
        <SearchResults />
      </Suspense>
    </Container>
  );
}

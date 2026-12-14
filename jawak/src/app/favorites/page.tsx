import type { Metadata } from "next";
import { FavoritesView } from "@/components/pages/favorites-view";
import { Container } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "المفضلة", robots: { index: false } };

export default function FavoritesPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-6 text-2xl font-bold text-ink">المفضلة</h1>
      <FavoritesView />
    </Container>
  );
}

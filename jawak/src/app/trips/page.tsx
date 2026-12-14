import type { Metadata } from "next";
import { TripsList } from "@/components/trips/trips-list";
import { ButtonLink, Container } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "رحلاتي", robots: { index: false } };

export default function TripsPage() {
  return (
    <Container className="py-6 sm:py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink">رحلاتي</h1>
        <ButtonLink href="/plan">خطط رحلة جديدة</ButtonLink>
      </div>
      <TripsList />
    </Container>
  );
}

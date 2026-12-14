import type { Metadata } from "next";
import { PlacesMap } from "@/components/pages/places-map";
import { Container } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "خريطة الأماكن القريبة",
  description: "خريطة تفاعلية للأماكن القريبة منك: كافيهات ومطاعم وحدائق وشواطئ ومولات، مع التصفية حسب المسافة والتقييم والتصنيف.",
  alternates: { canonical: "/map" },
};

export default function MapPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-4 text-2xl font-bold text-ink sm:text-3xl">خريطة الأماكن</h1>
      <PlacesMap />
    </Container>
  );
}

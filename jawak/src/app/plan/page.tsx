import type { Metadata } from "next";
import { Suspense } from "react";
import { TripPlanner } from "@/components/pages/trip-planner";
import { Container, Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "خطط طلعتك — رحلة يوم أو نهاية أسبوع",
  description: "خطط رحلتك داخل الخليج: الطقس المتوقع للوجهة، وأفضل وقت للانطلاق، وأماكن حقيقية للأنشطة والطعام والإقامة مع جدول زمني مقترح.",
  alternates: { canonical: "/plan" },
};

export default function PlanPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-1 text-2xl font-bold text-ink sm:text-3xl">خطط طلعتك</h1>
      <p className="mb-6 text-sm text-muted">رحلة يوم واحد، أو نهاية أسبوع، أو عدة أيام — مبنية على توقعات الطقس الفعلية للوجهة.</p>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <TripPlanner />
      </Suspense>
    </Container>
  );
}

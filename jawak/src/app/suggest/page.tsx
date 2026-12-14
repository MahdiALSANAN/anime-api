import type { Metadata } from "next";
import { SuggestForm } from "@/components/pages/suggest-form";
import { Container } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "اقترح لي طلعة",
  description: "حدد عدد الأشخاص والميزانية والمسافة والوقت المتاح، ويقترح لك جوّك 3 إلى 5 أماكن حقيقية تناسب الطقس الحالي.",
  alternates: { canonical: "/suggest" },
};

export default function SuggestPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-1 text-2xl font-bold text-ink sm:text-3xl">اقترح لي طلعة</h1>
      <p className="mb-6 text-sm text-muted">JAWAK SMART RECOMMENDATIONS — اقتراحات من أماكن حقيقية مرتبة حسب الطقس والمسافة والتقييم.</p>
      <SuggestForm />
    </Container>
  );
}

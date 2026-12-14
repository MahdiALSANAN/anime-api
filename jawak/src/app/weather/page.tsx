import type { Metadata } from "next";
import { GulfCities } from "@/components/home/gulf-cities";
import { LocatedOutlook } from "@/components/pages/located-outlook";
import { Container, SectionHeader } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "الطقس الآن وتوقعات 7 أيام",
  description: "الطقس اللحظي في موقعك أو مدينتك بالخليج: الحرارة والإحساس الحراري والرطوبة والرياح والغبار والأشعة فوق البنفسجية وتوقعات الساعات والأيام القادمة.",
  alternates: { canonical: "/weather" },
};

export default function WeatherPage() {
  return (
    <Container className="space-y-12 py-6 sm:py-8">
      <div>
        <h1 className="mb-1 text-2xl font-bold text-ink sm:text-3xl">الطقس الآن</h1>
        <p className="mb-6 text-sm text-muted">بيانات حقيقية تُحدَّث تلقائياً كل 15 دقيقة أثناء فتح الصفحة.</p>
        <LocatedOutlook sections={["weather", "hourly", "daily"]} />
      </div>
      <section aria-labelledby="gulf-title">
        <SectionHeader id="gulf-title" title="الطقس حسب الدولة والمدينة" icon="Globe" />
        <GulfCities perCountry={10} />
      </section>
    </Container>
  );
}

import type { Metadata } from "next";
import { LocatedOutlook } from "@/components/pages/located-outlook";
import { Card, Container } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "أفضل وقت للخروج اليوم",
  description: "متى أفضل وقت للخروج؟ جوّك يحسب أفضل الفترات للمشي والبحر والتخييم والشواء والجلسات الخارجية من توقعات الطقس الفعلية لموقعك.",
  alternates: { canonical: "/best-time" },
};

export default function BestTimePage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-1 text-2xl font-bold text-ink sm:text-3xl">أفضل وقت للخروج</h1>
      <p className="mb-6 text-sm text-muted">
        نقيّم كل ساعة من الـ48 ساعة القادمة حسب الحرارة والإحساس الحراري والرطوبة والرياح والغبار والأمطار والأشعة، ثم نعرض أفضل الفترات المتصلة.
      </p>
      <LocatedOutlook sections={["best"]} />
      <Card className="mt-10 p-5 text-sm leading-relaxed text-ink">
        <h2 className="mb-2 font-bold">كيف نحسب أفضل وقت؟</h2>
        <ul className="list-disc space-y-1 ps-5 text-muted">
          <li>نستخدم توقعات الساعات القادمة من مزود الطقس، ولا نستخدم أي أرقام ثابتة أو تقديرية.</li>
          <li>نحسب تقييماً لكل ساعة لكل نشاط بنفس قواعد «تقييم جوّك»، ثم نبحث عن فترات متصلة تتجاوز الحد الأدنى للمناسبة.</li>
          <li>إذا لم تصل أي ساعة إلى مستوى مناسب، نخبرك بذلك بدلاً من اقتراح وقت غير مناسب.</li>
        </ul>
      </Card>
    </Container>
  );
}

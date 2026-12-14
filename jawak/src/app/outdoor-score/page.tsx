import type { Metadata } from "next";
import { ScoreDetailsLive } from "@/components/pages/score-details";
import { Card, Container } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "تقييم الطلعات — هل الجو مناسب للخروج؟",
  description: "تقييم جوّك من 100 لمدى مناسبة الجو للمشي والبحر والتخييم والشواء وغسيل السيارة وركوب الدراجة والجلسات الخارجية والطلعات العائلية، مع شرح الأسباب.",
  alternates: { canonical: "/outdoor-score" },
};

export default function OutdoorScorePage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-1 text-2xl font-bold text-ink sm:text-3xl">تقييم جوّك للطلعات</h1>
      <p className="mb-6 text-sm text-muted">JAWAK OUTDOOR SCORE — درجة من 100 لكل نشاط، مع الأسباب وطريقة الحساب.</p>
      <ScoreDetailsLive />
      <Card className="mt-10 p-5 text-sm leading-relaxed">
        <h2 className="mb-2 font-bold text-ink">مستويات التقييم</h2>
        <ul className="num grid gap-1 text-muted sm:grid-cols-5">
          <li>80–100: ممتاز</li>
          <li>65–79: مناسب</li>
          <li>50–64: مناسب بشروط</li>
          <li>35–49: غير مفضل</li>
          <li>0–34: غير مناسب</li>
        </ul>
        <p className="mt-3 text-muted">
          لكل نشاط أوزان مختلفة؛ فالرياح مثلاً أهم للبحر والدراجة، والغبار والأمطار القادمة أهم لغسيل السيارة. لا يمكن لعامل جيد أن يخفي عاملاً سيئاً جداً: التقييم النهائي محدود بأسوأ عامل.
          في حالات العواصف الرعدية أو الأمطار الغزيرة أو الضباب يُخفض التقييم تلقائياً.
        </p>
      </Card>
    </Container>
  );
}

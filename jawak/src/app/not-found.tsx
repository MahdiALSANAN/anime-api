import { EmptyState, ButtonLink, Container } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <Container className="py-16">
      <EmptyState icon="Compass" title="الصفحة غير موجودة" action={<ButtonLink href="/">العودة للرئيسية</ButtonLink>}>
        ربما تغير الرابط أو أن المدينة غير مضافة بعد. جرّب البحث أو تصفح مدن الخليج.
      </EmptyState>
    </Container>
  );
}

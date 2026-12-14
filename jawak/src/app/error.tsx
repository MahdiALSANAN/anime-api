"use client";
import { Button, Container, EmptyState } from "@/components/ui/primitives";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="py-16">
      <EmptyState icon="CloudFog" title="حدث خطأ غير متوقع" action={<Button onClick={reset}>حاول مجدداً</Button>}>
        نعتذر، تعذر عرض هذه الصفحة الآن. إذا تكررت المشكلة تواصل معنا.
      </EmptyState>
    </Container>
  );
}

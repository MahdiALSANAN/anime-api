import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountView } from "@/components/pages/account-view";
import { Container, Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "حسابي", robots: { index: false } };

export default function AccountPage() {
  return (
    <Container className="py-6 sm:py-8">
      <h1 className="mb-6 text-2xl font-bold text-ink">حسابي</h1>
      <Suspense fallback={<Skeleton className="h-48" />}>
        <AccountView />
      </Suspense>
    </Container>
  );
}

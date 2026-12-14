import type { Metadata } from "next";
import { Suspense } from "react";
import { PlaceDetailsView } from "@/components/pages/place-details";
import { Container, Skeleton } from "@/components/ui/primitives";

// Place content comes live from the provider (Google terms forbid storing it), so these pages are not indexed.
export const metadata: Metadata = { title: "تفاصيل المكان", robots: { index: false, follow: true } };

async function Body({ params }: Pick<PageProps<"/place/[id]">, "params">) {
  const { id } = await params;
  return <PlaceDetailsView id={decodeURIComponent(id)} />;
}

export default function PlacePage(props: PageProps<"/place/[id]">) {
  return (
    <Container className="py-6 sm:py-8">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Body params={props.params} />
      </Suspense>
    </Container>
  );
}

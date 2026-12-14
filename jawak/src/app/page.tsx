import type { Metadata } from "next";
import { GulfCities } from "@/components/home/gulf-cities";
import { Hero } from "@/components/home/hero";
import { HomeLive } from "@/components/home/home-live";
import { JsonLd } from "@/components/seo/json-ld";
import { Container, SectionHeader } from "@/components/ui/primitives";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: { absolute: "جوّك | طقس الخليج وأفضل وقت للطلعة والأماكن القريبة" },
  description:
    "جوّك يجمع الطقس اللحظي لمدن السعودية والإمارات والكويت والبحرين وقطر وعُمان مع تقييم مناسبة الجو للطلعات وأفضل وقت للخروج وأماكن حقيقية قريبة منك.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const base = siteUrl();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "جوّك",
          alternateName: "JAWAK",
          url: base,
          inLanguage: "ar",
          potentialAction: { "@type": "SearchAction", target: `${base}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
        }}
      />
      <Hero />
      <Container className="relative z-10 -mt-12 space-y-14 pb-16 sm:-mt-16">
        <HomeLive />
        <section aria-labelledby="gulf-title">
          <SectionHeader id="gulf-title" title="استكشف مدن الخليج" icon="Globe" subtitle="الطقس والأماكن لأكثر من 100 مدينة في دول الخليج الست" />
          <GulfCities />
        </section>
      </Container>
    </>
  );
}

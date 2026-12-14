import { SearchBox } from "@/components/layout/header-client";
import { Container } from "@/components/ui/primitives";

/** «وين ودك تروح اليوم؟» — decorative sky/sea art in CSS/SVG (no stock imagery). */
export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-b from-navy-900 via-navy-800 to-sky-700 text-white">
      <svg className="absolute inset-x-0 bottom-0 -z-10 h-32 w-full text-bg" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true">
        <path fill="currentColor" fillOpacity="0.35" d="M0 96c160-40 320-40 480 0s320 40 480 0 320-40 480 0v64H0z" />
        <path fill="currentColor" d="M0 128c180-32 360-32 540 0s360 32 540 0 270-24 360-16v48H0z" />
      </svg>
      <div className="absolute -top-24 end-[-6rem] -z-10 size-72 rounded-full bg-sun-400/25 blur-3xl" aria-hidden="true" />
      <div className="absolute top-24 start-[-8rem] -z-10 size-80 rounded-full bg-teal-400/20 blur-3xl" aria-hidden="true" />
      <Container className="pb-24 pt-12 sm:pb-32 sm:pt-20">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sky-100 ring-1 ring-white/15">
          جوّك يحدد وين تروح
        </p>
        <h1 className="max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">وين ودك تروح اليوم؟</h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-sky-100 sm:text-lg">
          طقس لحظي لمدن الخليج، وتقييم لمدى مناسبة الجو للطلعات، وأفضل وقت للخروج، وأماكن حقيقية قريبة منك.
        </p>
        <div className="mt-6 max-w-xl text-ink">
          <SearchBox size="lg" placeholder="جرّب: كافيهات قريبة مني، أفضل شاطئ في الخبر…" />
        </div>
      </Container>
    </section>
  );
}

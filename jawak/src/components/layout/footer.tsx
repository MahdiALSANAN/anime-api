import Link from "next/link";
import { COUNTRIES, GEO_ATTRIBUTION } from "@/lib/geo/data";
import { countryPath } from "@/lib/geo/urls";
import { Container } from "@/components/ui/primitives";
import { FooterConsentLink } from "./footer-client";
import { LogoMark } from "./logo";

const cols = [
  {
    title: "جوّك",
    links: [
      { href: "/about", label: "من نحن" },
      { href: "/contact", label: "اتصل بنا" },
      { href: "/outdoor-score", label: "كيف نحسب تقييم الطلعة" },
      { href: "/account", label: "حسابي" },
    ],
  },
  {
    title: "اكتشف",
    links: [
      { href: "/weather", label: "الطقس" },
      { href: "/best-time", label: "أفضل وقت للخروج" },
      { href: "/places", label: "اكتشف الأماكن" },
      { href: "/map", label: "خريطة الأماكن" },
      { href: "/suggest", label: "اقترح لي طلعة" },
      { href: "/plan", label: "خطط رحلتك" },
    ],
  },
  {
    title: "قانوني",
    links: [
      { href: "/privacy", label: "سياسة الخصوصية" },
      { href: "/terms", label: "شروط الاستخدام" },
      { href: "/cookies", label: "سياسة ملفات الارتباط" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <Container className="grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-2">
            <LogoMark className="size-8" />
            <span className="text-lg font-bold">جوّك</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">جوّك يحدد وين تروح — الطقس والأماكن والطلعات في دول الخليج، في مكان واحد.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {COUNTRIES.map((c) => (
              <Link key={c.slug} href={countryPath(c.slug)} className="rounded-full bg-surface-2 px-3 py-1 text-xs text-muted hover:text-ink">
                {c.nameAr}
              </Link>
            ))}
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="text-sm font-semibold text-ink">{c.title}</p>
            <ul className="mt-3 grid gap-2 text-sm">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
              {c.title === "قانوني" && (
                <li>
                  <FooterConsentLink />
                </li>
              )}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-col gap-2 py-5 text-xs leading-relaxed text-muted md:flex-row md:items-center md:justify-between">
          <p>© جوّك JAWAK. تقييم جوّك مؤشر استرشادي مبني على بيانات الطقس المتاحة، وليس تحذيراً رسمياً.</p>
          <p>
            بيانات الطقس:{" "}
            <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
              Open-Meteo.com
            </a>{" "}
            (CC BY 4.0) · البيانات الجغرافية:{" "}
            <a className="underline" href={GEO_ATTRIBUTION.url} target="_blank" rel="noopener noreferrer">
              {GEO_ATTRIBUTION.name}
            </a>{" "}
            ({GEO_ATTRIBUTION.license}) · بيانات الأماكن: Google Maps / © OpenStreetMap contributors · Powered by Geoapify
          </p>
        </Container>
      </div>
    </footer>
  );
}

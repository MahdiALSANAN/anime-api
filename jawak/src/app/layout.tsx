import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { CookieConsent, ConsentedScripts } from "@/components/consent/consent";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { LocationDialog } from "@/components/location/location-dialog";
import { siteUrl } from "@/lib/env";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "جوّك | JAWAK — الطقس وأفضل الأماكن والطلعات في الخليج",
    template: "%s | جوّك",
  },
  description:
    "جوّك يحدد وين تروح: طقس مباشر وتوقعات دقيقة، تقييم ملاءمة الجو للأنشطة، أفضل وقت للخروج، واكتشاف الكافيهات والشواطئ والحدائق والأماكن القريبة منك في السعودية والإمارات والكويت والبحرين وقطر وعُمان.",
  applicationName: "جوّك JAWAK",
  openGraph: { type: "website", locale: "ar_SA", siteName: "جوّك JAWAK" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } : undefined,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f9fd" },
    { media: "(prefers-color-scheme: dark)", color: "#050f22" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Runs before paint: applies the saved theme (light by default) and Google Consent Mode defaults (denied).
const bootScript = `(function(){try{if(localStorage.getItem('jawak.theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}
window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
var c=null;try{c=JSON.parse(localStorage.getItem('jawak.consent.v1')||'null')}catch(e){}
gtag('consent','default',{analytics_storage:c&&c.analytics?'granted':'denied',ad_storage:c&&c.ads?'granted':'denied',ad_user_data:c&&c.ads?'granted':'denied',ad_personalization:c&&c.ads?'granted':'denied',wait_for_update:500});})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={plex.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="flex min-h-dvh flex-col overflow-x-clip font-sans antialiased">
        <a href="#main" className="sr-only fixed top-2 right-2 focus:not-sr-only focus:top-2 focus:right-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
          تخطَّ إلى المحتوى
        </a>
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <LocationDialog />
        <CookieConsent />
        <ConsentedScripts />
      </body>
    </html>
  );
}

"use client";
import Link from "next/link";
import Script from "next/script";
import { useState } from "react";
import { z } from "zod";
import { createLocalStore, useLocalStore } from "@/lib/client/local-store";
import { Button } from "@/components/ui/primitives";

const schema = z.object({ analytics: z.boolean(), ads: z.boolean(), at: z.number(), v: z.literal(1) });
export type Consent = z.infer<typeof schema>;

export const consentStore = createLocalStore<Consent>("jawak.consent.v1", (raw) => {
  const r = schema.safeParse(raw);
  return r.success ? r.data : null;
});

export function useConsent() {
  return useLocalStore(consentStore);
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: unknown[];
  }
}

function updateGoogleConsent(c: Consent) {
  window.gtag?.("consent", "update", {
    analytics_storage: c.analytics ? "granted" : "denied",
    ad_storage: c.ads ? "granted" : "denied",
    ad_user_data: c.ads ? "granted" : "denied",
    ad_personalization: c.ads ? "granted" : "denied",
  });
}

export function saveConsent(analytics: boolean, ads: boolean) {
  const c: Consent = { analytics, ads, at: Date.now(), v: 1 };
  consentStore.set(c);
  updateGoogleConsent(c);
}

export function openConsentSettings() {
  consentStore.set(null);
}

/** Cookie banner: equal-weight accept / reject, plus per-purpose settings. Necessary storage only by default. */
export function CookieConsent() {
  const consent = useConsent();
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  if (consent !== null) return null; // undefined (loading) or already decided

  return (
    <div role="dialog" aria-live="polite" aria-label="ملفات تعريف الارتباط" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-lift)] sm:p-5">
      <p className="text-sm font-semibold text-ink">خصوصيتك تهمنا</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        نستخدم تخزيناً ضرورياً لتشغيل الموقع (مثل حفظ مدينتك ومفضلتك على جهازك). وبموافقتك فقط نستخدم ملفات ارتباط للتحليلات والإعلانات.{" "}
        <Link href="/cookies" className="text-sky-600 underline dark:text-sky-300">
          سياسة ملفات الارتباط
        </Link>
      </p>
      {custom && (
        <div className="mt-3 grid gap-2 rounded-xl bg-surface-2 p-3 text-sm">
          <label className="flex items-center justify-between gap-3">
            <span>ضروري (دائماً مفعّل)</span>
            <input type="checkbox" checked disabled />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>التحليلات (Google Analytics)</span>
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>الإعلانات (Google AdSense)</span>
            <input type="checkbox" checked={ads} onChange={(e) => setAds(e.target.checked)} />
          </label>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {custom ? (
          <Button onClick={() => saveConsent(analytics, ads)}>حفظ اختياري</Button>
        ) : (
          <>
            <Button onClick={() => saveConsent(true, true)}>موافق على الكل</Button>
            <Button variant="outline" onClick={() => saveConsent(false, false)}>
              الضروري فقط
            </Button>
            <Button variant="ghost" onClick={() => setCustom(true)}>
              تخصيص
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Loads GA4 / AdSense scripts only after the matching consent. Nothing loads when not configured. */
export function ConsentedScripts() {
  const consent = useConsent();
  const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const adsClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  return (
    <>
      {ga && consent?.analytics && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">{`gtag('js', new Date()); gtag('config', '${ga}', { anonymize_ip: true });`}</Script>
        </>
      )}
      {adsClient && consent?.ads && (
        <Script
          id="adsense"
          async
          strategy="afterInteractive"
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsClient}`}
        />
      )}
    </>
  );
}

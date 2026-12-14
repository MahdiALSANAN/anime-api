import type { Metadata } from "next";
import { FooterConsentLink } from "@/components/layout/footer-client";
import { ProsePage } from "@/components/ui/prose";

export const metadata: Metadata = { title: "سياسة ملفات تعريف الارتباط", alternates: { canonical: "/cookies" } };

export default function CookiesPage() {
  return (
    <ProsePage title="سياسة ملفات تعريف الارتباط" path="/cookies" updated="14 ديسمبر 2026">
      <p>نستخدم الحد الأدنى من التخزين في متصفحك، ونطلب موافقتك قبل أي ملفات للتحليلات أو الإعلانات.</p>
      <h2>ضرورية (تعمل دائماً)</h2>
      <ul>
        <li><code>jawak.location.v1</code> — المدينة أو الموقع المقرّب الذي اخترته (تخزين محلي).</li>
        <li><code>jawak.favorites.v1</code> و<code>jawak.trips.v1</code> — المفضلة والرحلات على جهازك.</li>
        <li><code>jawak.theme</code> — الوضع الفاتح أو الداكن.</li>
        <li><code>jawak.consent.v1</code> — اختياراتك في هذه النافذة.</li>
        <li>ملفات جلسة Supabase (<code>sb-*</code>) — فقط إذا سجلت الدخول.</li>
      </ul>
      <h2>التحليلات (بموافقتك)</h2>
      <p>Google Analytics 4 لقياس الزيارات بشكل مجمّع. لا يُحمّل قبل موافقتك.</p>
      <h2>الإعلانات (بموافقتك)</h2>
      <p>Google AdSense لعرض إعلانات تساعد في إبقاء جوّك مجانياً. لا يُحمّل قبل موافقتك، ونعتمد وضع الموافقة من Google (Consent Mode v2).</p>
      <h2>تغيير اختياراتك</h2>
      <p>
        يمكنك تغيير اختياراتك في أي وقت: <FooterConsentLink />
      </p>
    </ProsePage>
  );
}

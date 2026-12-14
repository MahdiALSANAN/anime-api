"use client";
import { openConsentSettings } from "@/components/consent/consent";

export function FooterConsentLink() {
  return (
    <button onClick={openConsentSettings} className="text-muted hover:text-ink">
      إعدادات ملفات الارتباط
    </button>
  );
}

import type { Metadata } from "next";
import { ContactForm } from "@/components/pages/contact-form";
import { ProsePage } from "@/components/ui/prose";

export const metadata: Metadata = { title: "اتصل بنا", description: "تواصل مع فريق جوّك للاقتراحات أو الإبلاغ عن مشكلة في البيانات.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <ProsePage title="اتصل بنا" path="/contact">
      <p>يسعدنا سماع اقتراحاتك أو ملاحظاتك، أو إبلاغك عن مكان بمعلومات غير دقيقة.</p>
      <ContactForm />
    </ProsePage>
  );
}

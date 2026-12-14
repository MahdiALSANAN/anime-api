"use client";
import { useState } from "react";
import { Field, inputCls } from "@/components/forms/fields";
import { Button, Notice } from "@/components/ui/primitives";

export function ContactForm() {
  const [state, setState] = useState<{ status: "idle" | "sending" | "done" | "error"; msg?: string }>({ status: "idle" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fd.get("name"), email: fd.get("email"), topic: fd.get("topic"), message: fd.get("message"), website: fd.get("website") }),
      });
      const j = (await res.json()) as { ok: boolean; error?: string };
      setState(j.ok ? { status: "done" } : { status: "error", msg: j.error });
    } catch {
      setState({ status: "error", msg: "تعذر الإرسال. حاول لاحقاً." });
    }
  }
  if (state.status === "done") return <Notice icon="Check">وصلتنا رسالتك، شكراً لك. سنرد عليك في أقرب وقت.</Notice>;
  return (
    <form onSubmit={submit} className="not-prose space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="الاسم">
          <input name="name" required maxLength={80} className={inputCls} />
        </Field>
        <Field label="البريد الإلكتروني">
          <input name="email" type="email" required maxLength={120} className={inputCls} dir="ltr" />
        </Field>
      </div>
      <Field label="الموضوع">
        <select name="topic" className={inputCls}>
          <option value="general">استفسار عام</option>
          <option value="report">الإبلاغ عن بيانات غير دقيقة</option>
          <option value="suggestion">اقتراح</option>
          <option value="business">تعاون أو إعلان</option>
          <option value="privacy">الخصوصية وحذف البيانات</option>
        </select>
      </Field>
      <Field label="الرسالة">
        <textarea name="message" required minLength={10} maxLength={3000} rows={6} className={inputCls} />
      </Field>
      {/* honeypot */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state.status === "error" && <Notice tone="warn">{state.msg}</Notice>}
      <Button type="submit" disabled={state.status === "sending"}>
        {state.status === "sending" ? "جارٍ الإرسال…" : "إرسال"}
      </Button>
      <p className="text-xs text-muted">نستخدم بياناتك للرد على رسالتك فقط. راجع سياسة الخصوصية.</p>
    </form>
  );
}

"use client";
import { useActionState } from "react";
import { inputCls } from "@/components/forms/fields";
import { Button } from "@/components/ui/primitives";
import { saveActivityRule, saveEditorial, type ActionResult } from "./actions";

export function RuleForm({ activity, nameAr, current, enabled, defaults }: { activity: string; nameAr: string; current: string; enabled: boolean; defaults: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveActivityRule, null);
  return (
    <form action={action} className="space-y-2 rounded-xl border border-line p-3">
      <input type="hidden" name="activity" value={activity} />
      <div className="flex items-center justify-between">
        <p className="font-semibold text-ink">{nameAr}</p>
        <label className="flex items-center gap-1 text-xs text-muted">
          <input type="checkbox" name="enabled" defaultChecked={enabled} /> مفعّل
        </label>
      </div>
      <textarea name="rules" defaultValue={current} rows={6} dir="ltr" placeholder='{"factors":[...]} — اتركه فارغاً لاستخدام القواعد الافتراضية' className={`${inputCls} font-mono text-xs`} />
      <details className="text-xs text-muted">
        <summary className="cursor-pointer">القواعد الافتراضية</summary>
        <pre dir="ltr" className="mt-1 max-h-48 overflow-auto rounded bg-surface-2 p-2">{defaults}</pre>
      </details>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} className="py-1.5">
          حفظ
        </Button>
        {state && <span className={state.ok ? "text-xs text-teal-600" : "text-xs text-rose-600"}>{state.message}</span>}
      </div>
    </form>
  );
}

export function EditorialForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveEditorial, null);
  return (
    <form action={action} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-3">
        <select name="kind" className={inputCls}>
          <option value="city_intro">مقدمة مدينة</option>
          <option value="guide">دليل</option>
          <option value="page">صفحة</option>
        </select>
        <input name="key" placeholder="saudi/qatif" dir="ltr" className={inputCls} required />
        <select name="status" className={inputCls}>
          <option value="draft">مسودة</option>
          <option value="published">منشور</option>
        </select>
      </div>
      <input name="title_ar" placeholder="العنوان" className={inputCls} required />
      <textarea name="body_ar" placeholder="المحتوى" rows={5} className={inputCls} required />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>حفظ المحتوى</Button>
        {state && <span className={state.ok ? "text-xs text-teal-600" : "text-xs text-rose-600"}>{state.message}</span>}
      </div>
    </form>
  );
}

"use client";
import type { User } from "@supabase/supabase-js";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { mergeRemoteFavorites } from "@/components/favorites/favorites-store";
import { CitySelect, Field, inputCls, Segmented } from "@/components/forms/fields";
import { Button, Card, Notice, Skeleton } from "@/components/ui/primitives";
import { getBrowserSupabase } from "@/lib/supabase/client";

const ACTIVITIES = [
  ["walking", "المشي"],
  ["beach", "البحر"],
  ["camping", "التخييم"],
  ["bbq", "الشواء"],
  ["cycling", "الدراجة"],
  ["outdoor_seating", "الجلسات الخارجية"],
  ["family_outing", "الطلعات العائلية"],
] as const;

type Prefs = { home_city_key: string | null; group_type: string | null; favorite_activities: string[]; save_search_history: boolean };

export function AccountView() {
  const sb = getBrowserSupabase();
  const sp = useSearchParams();
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  if (!sb) {
    return (
      <Notice icon="Info">
        الحسابات غير مفعّلة في هذه النسخة بعد (تحتاج إعداد Supabase). يمكنك استخدام جوّك بالكامل دون حساب، وتُحفظ المفضلة والرحلات على جهازك.
      </Notice>
    );
  }
  if (user === undefined) return <Skeleton className="h-48" />;
  return (
    <>
      {sp.get("error") === "auth" && <Notice tone="warn" className="mb-4">انتهت صلاحية رابط الدخول أو أنه غير صالح. اطلب رابطاً جديداً.</Notice>}
      {user ? <SignedIn user={user} /> : <SignIn />}
    </>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  return (
    <Card className="max-w-md p-6">
      <h2 className="text-lg font-bold text-ink">تسجيل الدخول أو إنشاء حساب</h2>
      <p className="mt-1 text-sm text-muted">بدون كلمة مرور: نرسل لك رابط دخول على بريدك.</p>
      {state === "sent" ? (
        <Notice icon="Check" className="mt-4">أرسلنا رابط الدخول إلى {email}. افتح بريدك واضغط الرابط.</Notice>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setState("sending");
            const { error } = await getBrowserSupabase()!.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
            setState(error ? "error" : "sent");
          }}
        >
          <Field label="البريد الإلكتروني">
            <input type="email" required dir="ltr" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
          {state === "error" && <Notice tone="warn">تعذر إرسال الرابط. تحقق من البريد وحاول مجدداً بعد قليل.</Notice>}
          <Button type="submit" className="w-full" disabled={state === "sending"}>
            {state === "sending" ? "جارٍ الإرسال…" : "أرسل رابط الدخول"}
          </Button>
        </form>
      )}
      <p className="mt-4 text-xs text-muted">بإنشاء حساب توافق على شروط الاستخدام وسياسة الخصوصية. الحساب اختياري.</p>
    </Card>
  );
}

function SignedIn({ user }: { user: User }) {
  const sb = getBrowserSupabase()!;
  const [name, setName] = useState("");
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [notify, setNotify] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void mergeRemoteFavorites();
    sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle().then(({ data }) => setName(data?.display_name ?? ""));
    sb.from("user_preferences").select("home_city_key, group_type, favorite_activities, save_search_history").eq("user_id", user.id).maybeSingle().then(({ data }) =>
      setPrefs(data ?? { home_city_key: null, group_type: null, favorite_activities: [], save_search_history: false }),
    );
    sb.from("notification_subscriptions").select("consent").eq("user_id", user.id).limit(1).then(({ data }) => setNotify(Boolean(data?.[0]?.consent)));
  }, [sb, user.id]);

  async function save() {
    if (!prefs) return;
    const city = prefs.home_city_key;
    const r1 = await sb.from("profiles").update({ display_name: name.trim().slice(0, 60) || null }).eq("id", user.id);
    const r2 = await sb.from("user_preferences").upsert({ user_id: user.id, ...prefs, updated_at: new Date().toISOString() });
    // One subscription per user (their home city). Replaced on every save; removed when consent is withdrawn.
    let r3: { error: unknown } = await sb.from("notification_subscriptions").delete().eq("user_id", user.id);
    if (!r3.error && notify && city) {
      r3 = await sb.from("notification_subscriptions").insert({ user_id: user.id, city_key: city, activities: prefs.favorite_activities, consent: true, consented_at: new Date().toISOString() });
    }
    setMsg(r1.error || r2.error || r3.error ? "تعذر حفظ بعض الإعدادات." : "تم الحفظ.");
  }

  if (!prefs) return <Skeleton className="h-64" />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4 p-6">
        <div>
          <p className="text-sm text-muted">مسجل الدخول باسم</p>
          <p className="font-semibold text-ink" dir="ltr">{user.email}</p>
        </div>
        <Field label="اسم العرض (اختياري)">
          <input className={inputCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="مدينتي">
          <CitySelect placeholder="اختر مدينتك" value={prefs.home_city_key ?? ""} onChange={(v) => setPrefs({ ...prefs, home_city_key: v })} />
        </Field>
        <Field label="أخرج غالباً">
          <Segmented label="مع من" value={prefs.group_type ?? "family"} onChange={(v) => setPrefs({ ...prefs, group_type: v })} options={[{ value: "solo", label: "بمفردي" }, { value: "family", label: "مع العائلة" }, { value: "friends", label: "مع الأصدقاء" }]} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">أنشطتي المفضلة</legend>
          <div className="flex flex-wrap gap-2">
            {ACTIVITIES.map(([id, label]) => {
              const on = prefs.favorite_activities.includes(id);
              return (
                <label key={id} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${on ? "border-sky-500 bg-sky-50 text-sky-700 dark:bg-navy-700 dark:text-sky-200" : "border-line text-ink"}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => setPrefs({ ...prefs, favorite_activities: on ? prefs.favorite_activities.filter((a) => a !== id) : [...prefs.favorite_activities, id] })} />
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <label className="flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" className="mt-1" checked={prefs.save_search_history} onChange={(e) => setPrefs({ ...prefs, save_search_history: e.target.checked })} />
          احفظ سجل عمليات البحث في حسابي
        </label>
        <label className="flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" className="mt-1" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span>
            أوافق على تلقي تنبيهات جوّك لمدينتي (مثل: الجو مناسب غداً، أمطار متوقعة).
            <span className="block text-xs text-muted">تحليل استرشادي وليس تنبيهاً رسمياً. تظهر داخل حسابك ويمكنك إيقافها في أي وقت.</span>
          </span>
        </label>
        <Button onClick={save}>حفظ</Button>
        {msg && <p className="text-sm text-muted">{msg}</p>}
      </Card>
      <div className="space-y-4">
        <Notifications userId={user.id} />
        <Card className="space-y-3 p-6">
          <h2 className="font-bold text-ink">الحساب</h2>
          <Button variant="outline" onClick={() => sb.auth.signOut()}>
            تسجيل الخروج
          </Button>
          <DeleteAccount />
        </Card>
      </div>
    </div>
  );
}

function Notifications({ userId }: { userId: string }) {
  const sb = getBrowserSupabase()!;
  const [items, setItems] = useState<{ id: number; title: string; body: string; created_at: string }[] | null>(null);
  useEffect(() => {
    sb.from("notifications").select("id, title, body, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(10).then(({ data }) => setItems(data ?? []));
  }, [sb, userId]);
  return (
    <Card className="p-6">
      <h2 className="mb-2 font-bold text-ink">تنبيهاتي</h2>
      {items === null ? (
        <Skeleton className="h-16" />
      ) : items.length ? (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id} className="rounded-xl bg-surface-2 px-3 py-2 text-sm">
              <p className="font-semibold text-ink">{n.title}</p>
              <p className="text-muted">{n.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">لا توجد تنبيهات.</p>
      )}
    </Card>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!confirm) {
    return (
      <Button variant="ghost" className="text-rose-600" onClick={() => setConfirm(true)}>
        حذف حسابي وبياناتي
      </Button>
    );
  }
  return (
    <div className="rounded-xl border border-rose-200 p-3 text-sm dark:border-rose-500/30">
      <p className="text-ink">سيُحذف حسابك والمفضلة والرحلات والتفضيلات المحفوظة في الحساب نهائياً. هل أنت متأكد؟</p>
      <div className="mt-2 flex gap-2">
        <Button
          className="bg-rose-600 hover:bg-rose-700"
          onClick={async () => {
            const res = await fetch("/api/account/delete", { method: "POST" });
            const j = (await res.json()) as { ok: boolean; error?: string };
            if (j.ok) {
              await getBrowserSupabase()?.auth.signOut();
              router.replace("/");
            }
            else setErr(j.error ?? "تعذر الحذف");
          }}
        >
          نعم، احذف
        </Button>
        <Button variant="ghost" onClick={() => setConfirm(false)}>
          إلغاء
        </Button>
      </div>
      {err && <p className="mt-2 text-rose-600">{err}</p>}
    </div>
  );
}

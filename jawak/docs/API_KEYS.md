# مفاتيح API — كيف تحصل على كل مفتاح

> الموقع يعمل **بدون أي مفتاح** (Open-Meteo غير التجاري + OpenStreetMap) لأغراض التطوير والتجربة.
> قبل الإطلاق التجاري (مع إعلانات) يلزم على الأقل: مفتاح Open-Meteo التجاري، و Supabase، ويُفضّل Google Maps Platform.

| المتغير | ضروري؟ | سري؟ | المصدر |
|---|---|---|---|
| `OPEN_METEO_API_KEY` | للاستخدام التجاري | نعم | open-meteo.com/en/pricing |
| `WEATHERAPI_KEY` | اختياري (احتياطي) | نعم | weatherapi.com |
| `GOOGLE_MAPS_SERVER_KEY` | موصى به | نعم | Google Cloud Console |
| `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` | للخريطة التفاعلية | عام (مقيّد بالنطاق) | Google Cloud Console |
| `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` | للخريطة | عام | Google Cloud → Map Management |
| `NEXT_PUBLIC_SUPABASE_URL` / `ANON_KEY` | للحسابات والإدارة | عام | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | للحذف/الإحصائيات/السجلات | **سري جداً** | Supabase → Project Settings → API |
| `CRON_SECRET` | للإشعارات | نعم | أنشئه: `openssl rand -hex 24` |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | اختياري | عام | analytics.google.com |
| `NEXT_PUBLIC_ADSENSE_CLIENT` و `..._SLOT_*` | بعد قبول AdSense | عام | adsense.google.com |

## Open-Meteo
1. افتح https://open-meteo.com/en/pricing واختر خطة (Standard تكفي للبداية).
2. بعد الاشتراك ستحصل على API key — ضعه في `OPEN_METEO_API_KEY`. سيتحول التطبيق تلقائياً إلى خوادم `customer-*.open-meteo.com`.
3. اذكر المصدر (CC BY 4.0) — موجود في الفوتر وبطاقة الطقس.

## Geoapify (الأماكن — موصى به للبداية)
1. سجّل في https://myprojects.geoapify.com (بدون بطاقة).
2. أنشئ مشروعاً وانسخ API Key.
3. ضعه في `GEOAPIFY_API_KEY` (سري — في الخادم فقط، ليس `NEXT_PUBLIC_`).
- الخطة المجانية: 3,000 طلب يومياً. النتائج تُخزَّن مؤقتاً ساعات لتقليل الاستهلاك.
- الإسناد «Powered by Geoapify» و«© OpenStreetMap contributors» يظهر تلقائياً في الموقع.
- عند وجود مفتاح Google يُستخدم Google أولاً ثم Geoapify ثم OpenStreetMap.

## Google Maps Platform
1. https://console.cloud.google.com → أنشئ مشروعاً وفعّل الفوترة (Billing).
2. APIs & Services → Library: فعّل **Places API (New)**، **Geocoding API**، **Routes API** (اختياري)، **Maps JavaScript API**.
3. Credentials → Create API key مرتين:
   - **مفتاح الخادم**: Application restrictions = IP addresses (أو None على Vercel)، API restrictions = Places API (New), Geocoding API, Routes API → `GOOGLE_MAPS_SERVER_KEY`.
   - **مفتاح المتصفح**: Application restrictions = Websites (`https://your-domain/*`)، API restrictions = Maps JavaScript API فقط → `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`.
4. Map Management → Create Map ID (JavaScript, Vector) → `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`.
5. ضع **حدود حصص يومية** (Quotas) و **تنبيهات ميزانية** (Budgets & alerts) لتجنب الفواتير المفاجئة.

## Supabase
1. https://supabase.com → New project (اختر منطقة قريبة، مثل Frankfurt أو Mumbai).
2. Project Settings → API: انسخ Project URL و anon key و service_role key.
3. نفّذ ملف الترحيل والبذور (انظر README).
4. Authentication → Providers → Email (مفعّل افتراضياً). Authentication → URL Configuration → Site URL ورابط `/auth/callback`.

## Google Analytics 4 / AdSense
- GA4: Admin → Data streams → Web → Measurement ID (G-XXXX).
- AdSense: أضف الموقع، انتظر الموافقة، ثم أنشئ Ad units لكل موضع وضع معرّفاتها في `NEXT_PUBLIC_ADSENSE_SLOT_*`. ملف `/ads.txt` يُولَّد تلقائياً من `NEXT_PUBLIC_ADSENSE_CLIENT`.
- لا تُحمّل أي منهما قبل موافقة الزائر عبر نافذة ملفات الارتباط.

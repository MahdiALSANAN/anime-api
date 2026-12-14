# البنية التقنية — JAWAK

## التقنيات
Next.js 16 (App Router، Cache Components، Partial Prefetching) · React 19 · TypeScript · Tailwind CSS v4 · Lucide · IBM Plex Sans Arabic · Supabase (PostgreSQL + PostGIS + RLS + Auth) · Zod · Vitest.

## المجلدات
```
src/
  app/                 الصفحات ومسارات API (route handlers)
    [country]/[...path]  صفحات الدولة/المنطقة/المدينة الديناميكية
    api/                 outlook, places/*, suggest, trip/plan, geo/reverse, contact, cron, health…
    admin/               لوحة الإدارة (Server Actions + requireAdmin)
  components/          واجهة المستخدم (weather, score, best-time, places, home, layout, consent, ads…)
  lib/
    weather/           WeatherProvider + open-meteo + weatherapi + service (cache/fallback/circuit breaker)
    scoring/           JAWAK OUTDOOR SCORE (قواعد قابلة للتعديل) + BEST TIME TO GO
    places/            PlacesProvider + google + osm + التصنيفات + وسوم ملاءمة الطقس
    recommend/         JAWAK SMART RECOMMENDATIONS (حتمي، بدون AI)
    trip/              «خطط طلعتك»
    search/            فهم البحث العربي/الإنجليزي
    geo/               المدن، المسافات، الروابط
    notifications/     قواعد الإشعارات الاختيارية
    supabase/ security/ api/ observability/
  data/geo/gulf.json   6 دول، 49 منطقة، 105 مدن
supabase/              ملف الترحيل + بيانات البذر
tests/unit/            اختبارات Vitest
```

## طبقة المزودين (Provider layer)
كل مصدر خارجي خلف واجهة موحّدة، ويمكن استبداله دون تعديل الواجهة:

| الواجهة | التنفيذ الحالي | ملاحظات |
|---|---|---|
| WeatherProvider | Open-Meteo (أساسي)، WeatherAPI (احتياطي) | `WEATHER_PROVIDER`, `WEATHER_FALLBACK_PROVIDER` |
| AirQualityProvider / MarineProvider | Open-Meteo Air Quality (يشمل الغبار) و Marine | مدمجة في Forecast؛ فشلها تحذير لا يوقف الطقس |
| PlacesProvider | Google Places API (New) / OpenStreetMap Overpass | `PLACES_PROVIDER=auto` |
| MapsProvider | Google Maps JS (@vis.gl) + روابط الاتجاهات + Routes Matrix | الخريطة تُعرض فقط بوجود مفتاح المتصفح |
| EventsProvider | غير مفعّل | لا يوجد مصدر فعاليات مرخّص بعد — لا نعرض فعاليات مختلقة |

## التخزين المؤقت وتقليل الاستهلاك
- الإحداثيات تُقرّب إلى منزلتين (~1 كم) فيتشارك المستخدمون القريبون نفس النتيجة ولا تُرسل الإحداثيات الدقيقة للمزود.
- `'use cache'` مع ملف `weather` (صالح 15 دقيقة) — الفشل يُخزن ثوانٍ فقط.
- قاطع دائرة: عند 429/401/403 يُوقف المزود مؤقتاً وينتقل للاحتياطي.
- حد أقصى 4 طلبات متزامنة لـ Open-Meteo لكل خادم.
- الواجهة تحدّث كل 15 دقيقة فقط والتبويب ظاهر.
- صفحات المدن: تُبنى مسبقاً أكبر 4 مدن لكل دولة، والبقية تُولَّد عند أول زيارة ثم تُخزن (ISR).
- بيانات Google Places **لا تُخزن** (شروط Google) — فقط معرّف المكان في المفضلة. بيانات OSM تُخزن ساعة.

## محرك التقييم
لكل نشاط عوامل (حرارة محسوسة، رطوبة، رياح، هبات، غبار، UV، أمطار، رؤية، موج…) بمنحنيات وأوزان. النتيجة = متوسط مرجّح ثم سقف «أسوأ عامل + 35»، ثم سقوف لرموز الطقس (عاصفة 15، مطر غزير 25…). القواعد الافتراضية في `src/lib/scoring/rules.ts`، وتعديلها من لوحة الإدارة (JSON يُتحقق منه بـ Zod).

## الأمان والخصوصية
- المفاتيح السرية في متغيرات الخادم فقط؛ صور Google تمر عبر `/api/places/photo` حتى لا يظهر المفتاح.
- RLS على كل الجداول؛ `is_admin()` في قاعدة البيانات؛ لوحة الإدارة تتحقق على الخادم في كل طلب وكل Server Action.
- تحديد معدل الطلبات لكل مسار API (ذاكرة لكل خادم — للإنتاج الموزّع استخدم Upstash/Redis).
- التحقق من المدخلات بـ Zod وحد حجم 20KB للطلبات.
- ترويسات أمان (HSTS، X-Frame-Options، Permissions-Policy…) و`noindex` للبحث والحساب والإدارة.
- Consent Mode v2: التحليلات والإعلانات مرفوضة افتراضياً ولا تُحمّل قبل الموافقة.

## SEO
SSR/ISR لصفحات المدن، metadata و canonical لكل صفحة، `sitemap.xml` (224 رابطاً)، `robots.txt`، Open Graph، JSON-LD (WebSite + SearchAction، City، BreadcrumbList)، روابط داخلية بين المدن القريبة.

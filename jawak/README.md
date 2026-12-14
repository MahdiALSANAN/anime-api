# جوّك | JAWAK — «جوّك يحدد وين تروح»

منصة خليجية مجانية تجمع **الطقس اللحظي** لمدن السعودية والإمارات والكويت والبحرين وقطر وعُمان مع:
**تقييم جوّك للطلعات** (JAWAK OUTDOOR SCORE)، و**أفضل وقت للخروج** (BEST TIME TO GO)، و**أماكن حقيقية قريبة**، و**اقترح لي طلعة**، و**خطط طلعتك**.

> هذا المجلد (`jawak/`) مشروع مستقل داخل المستودع، ولا يمس ملفات مشروع anime-api الموجودة.

## التشغيل محلياً

```bash
cd jawak
cp .env.example .env.local     # يعمل الموقع بدون أي مفتاح: Open-Meteo (غير تجاري) + OpenStreetMap
npm install
npm run dev                    # http://localhost:3000
```

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | خادم التطوير |
| `npm run build && npm start` | بناء وتشغيل الإنتاج |
| `npm test` | اختبارات الوحدات (Vitest) |
| `npm run typecheck` | فحص الأنواع (TypeScript) |
| `npm run lint` | ESLint |
| `npm run seed:geo` | إعادة توليد بيانات المدن (`src/data/geo/gulf.json` + SQL) |
| `npm run seed:categories` | توليد SQL لتصنيفات الأماكن |

## قاعدة البيانات (Supabase)

1. أنشئ مشروعاً في [supabase.com](https://supabase.com) وفعّل PostGIS (يتم تلقائياً من ملف الترحيل).
2. نفّذ `supabase/migrations/20261214000000_init.sql` ثم `supabase/seed/001_geo_seed.sql` و`002_place_categories.sql`.
3. لجعل مستخدم مشرفاً (لا يمكن ذلك من الواجهة — صلاحية حقيقية في قاعدة البيانات):
   ```sql
   update public.profiles set role = 'admin' where id = '<user-uuid>';
   ```
4. في Authentication → URL Configuration أضف `https://your-domain/auth/callback`.

## الإشعارات (اختيارية)
`POST /api/cron/notifications` مع `Authorization: Bearer $CRON_SECRET` (مثلاً Vercel Cron كل 3 ساعات). تُرسل فقط لمن وافق صراحة، وكل إشعار يحمل عبارة «تحليل جوّك الاسترشادي وليس تنبيهاً رسمياً».

## الوثائق
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — البنية وطبقات المزودين والتخزين المؤقت والأمان.
- [docs/API_KEYS.md](docs/API_KEYS.md) — كل مفتاح وكيف تحصل عليه.
- [docs/COSTS.md](docs/COSTS.md) — التكاليف المتوقعة.
- [docs/PHASES.md](docs/PHASES.md) — مراحل التنفيذ وحالة كل مرحلة وما تبقى.

## مصادر البيانات والتراخيص
- الطقس: [Open-Meteo](https://open-meteo.com) — CC BY 4.0 (الاستخدام التجاري يتطلب اشتراكاً).
- المدن: [Countries States Cities Database](https://github.com/dr5hn/countries-states-cities-database) — ODbL-1.0، مع تصحيحات تحريرية مُعلَّمة.
- الأماكن: Google Places API (New) — لا نخزن إلا معرّف المكان؛ أو Geoapify (بيانات OpenStreetMap، خطة مجانية 3,000 طلب يومياً)؛ أو OpenStreetMap Overpass — ODbL.

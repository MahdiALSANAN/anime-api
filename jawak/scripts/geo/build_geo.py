#!/usr/bin/env python3
"""
Build JAWAK's Gulf geographic dataset.

Source data: "Countries States Cities Database" by dr5hn
  https://github.com/dr5hn/countries-states-cities-database
  License: Open Database License (ODbL-1.0) — attribution required.

Usage:
  1. Download the source files into a folder (e.g. /tmp/geo):
       states.json
       cities_SA.json cities_AE.json cities_KW.json cities_BH.json cities_QA.json cities_OM.json
     (from master/json/states.json and master/contributions/cities/<CC>.json)
  2. python3 scripts/geo/build_geo.py /tmp/geo

Outputs:
  src/data/geo/gulf.json            – used by the app at build/run time
  supabase/seed/001_geo_seed.sql    – seed for countries/regions/cities tables

Editorial rules:
  * Arabic names are reviewed manually (the source has some wrong Arabic labels).
  * Where the source coordinate is clearly off for the city centre, an editorial
    coordinate is used and the city is marked `coordSource: "editorial"`.
  * Cities that are not in the source dataset are added only when their location
    is well known, and are marked `coordSource: "editorial"`.
  * No neighbourhood (district) data is invented: districts are filled at runtime
    from reverse geocoding (when configured) or added later by admins.
"""
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

COUNTRIES = [
    # slug, iso2, ar, en, tz, cityUrlStyle, capital slug
    ("saudi", "SA", "السعودية", "Saudi Arabia", "Asia/Riyadh", "nested", "riyadh"),
    ("uae", "AE", "الإمارات", "United Arab Emirates", "Asia/Dubai", "flat", "abu-dhabi"),
    ("kuwait", "KW", "الكويت", "Kuwait", "Asia/Kuwait", "flat", "kuwait-city"),
    ("bahrain", "BH", "البحرين", "Bahrain", "Asia/Bahrain", "flat", "manama"),
    ("qatar", "QA", "قطر", "Qatar", "Asia/Qatar", "flat", "doha"),
    ("oman", "OM", "عُمان", "Oman", "Asia/Muscat", "flat", "muscat"),
]

COUNTRY_FULL_AR = {
    "SA": "المملكة العربية السعودية",
    "AE": "الإمارات العربية المتحدة",
    "KW": "دولة الكويت",
    "BH": "مملكة البحرين",
    "QA": "دولة قطر",
    "OM": "سلطنة عُمان",
}

# dataset state id -> (slug, arabic name, english name)
REGIONS = {
    # Saudi Arabia
    2849: ("riyadh-region", "منطقة الرياض", "Riyadh Region"),
    2850: ("makkah-region", "منطقة مكة المكرمة", "Makkah Region"),
    2851: ("madinah-region", "منطقة المدينة المنورة", "Madinah Region"),
    2856: ("eastern", "المنطقة الشرقية", "Eastern Province"),
    2861: ("qassim", "منطقة القصيم", "Al-Qassim Region"),
    2853: ("asir", "منطقة عسير", "Asir Region"),
    2852: ("tabuk-region", "منطقة تبوك", "Tabuk Region"),
    2855: ("hail-region", "منطقة حائل", "Ha'il Region"),
    2858: ("jazan-region", "منطقة جازان", "Jazan Region"),
    2860: ("najran-region", "منطقة نجران", "Najran Region"),
    2859: ("al-baha-region", "منطقة الباحة", "Al Bahah Region"),
    2854: ("northern-borders", "منطقة الحدود الشمالية", "Northern Borders Region"),
    2857: ("al-jouf", "منطقة الجوف", "Al Jouf Region"),
    # UAE
    3396: ("abu-dhabi-emirate", "إمارة أبوظبي", "Abu Dhabi Emirate"),
    3391: ("dubai-emirate", "إمارة دبي", "Dubai Emirate"),
    3390: ("sharjah-emirate", "إمارة الشارقة", "Sharjah Emirate"),
    3395: ("ajman-emirate", "إمارة عجمان", "Ajman Emirate"),
    3392: ("umm-al-quwain-emirate", "إمارة أم القيوين", "Umm Al Quwain Emirate"),
    3394: ("ras-al-khaimah-emirate", "إمارة رأس الخيمة", "Ras Al Khaimah Emirate"),
    3393: ("fujairah-emirate", "إمارة الفجيرة", "Fujairah Emirate"),
    # Kuwait
    976: ("capital-governorate", "محافظة العاصمة", "Capital Governorate"),
    973: ("hawalli-governorate", "محافظة حولي", "Hawalli Governorate"),
    975: ("farwaniya-governorate", "محافظة الفروانية", "Farwaniya Governorate"),
    977: ("ahmadi-governorate", "محافظة الأحمدي", "Ahmadi Governorate"),
    972: ("jahra-governorate", "محافظة الجهراء", "Jahra Governorate"),
    974: ("mubarak-al-kabeer-governorate", "محافظة مبارك الكبير", "Mubarak Al-Kabeer Governorate"),
    # Bahrain
    1992: ("capital-governorate", "محافظة العاصمة", "Capital Governorate"),
    1995: ("muharraq-governorate", "محافظة المحرق", "Muharraq Governorate"),
    1994: ("northern-governorate", "المحافظة الشمالية", "Northern Governorate"),
    1993: ("southern-governorate", "المحافظة الجنوبية", "Southern Governorate"),
    # Qatar
    3181: ("doha-municipality", "بلدية الدوحة", "Doha Municipality"),
    3177: ("al-rayyan-municipality", "بلدية الريان", "Al Rayyan Municipality"),
    3179: ("al-wakrah-municipality", "بلدية الوكرة", "Al Wakrah Municipality"),
    3183: ("al-khor-municipality", "بلدية الخور والذخيرة", "Al Khor Municipality"),
    3180: ("al-shamal-municipality", "بلدية الشمال", "Al Shamal Municipality"),
    3184: ("umm-salal-municipality", "بلدية أم صلال", "Umm Salal Municipality"),
    3182: ("al-daayen-municipality", "بلدية الضعاين", "Al Daayen Municipality"),
    3178: ("al-shahaniya-municipality", "بلدية الشحانية", "Al Shahaniya Municipality"),
    # Oman
    3055: ("muscat-governorate", "محافظة مسقط", "Muscat Governorate"),
    3057: ("dhofar", "محافظة ظفار", "Dhofar Governorate"),
    3048: ("north-batinah", "محافظة شمال الباطنة", "North Al Batinah Governorate"),
    3049: ("south-batinah", "محافظة جنوب الباطنة", "South Al Batinah Governorate"),
    3058: ("dakhiliyah", "محافظة الداخلية", "Ad Dakhiliyah Governorate"),
    3053: ("north-sharqiyah", "محافظة شمال الشرقية", "North Ash Sharqiyah Governorate"),
    3054: ("south-sharqiyah", "محافظة جنوب الشرقية", "South Ash Sharqiyah Governorate"),
    3047: ("dhahirah", "محافظة الظاهرة", "Ad Dhahirah Governorate"),
    3059: ("buraimi-governorate", "محافظة البريمي", "Al Buraimi Governorate"),
    3056: ("wusta", "محافظة الوسطى", "Al Wusta Governorate"),
    3052: ("musandam", "محافظة مسندم", "Musandam Governorate"),
}

# (dataset city id or None, region state id, slug, arabic, english, coastal, override (lat, lon) or None)
CITIES = [
    # ---------------- Saudi Arabia: Eastern Province
    (102835, 2856, "qatif", "القطيف", "Qatif", True, None),
    (102851, 2856, "dammam", "الدمام", "Dammam", True, None),
    (102862, 2856, "khobar", "الخبر", "Khobar", True, None),
    (102852, 2856, "dhahran", "الظهران", "Dhahran", False, None),
    (102823, 2856, "jubail", "الجبيل", "Jubail", True, None),
    (102873, 2856, "ras-tanura", "رأس تنورة (رحيمة)", "Ras Tanura (Rahimah)", True, None),
    (148571, 2856, "sayhat", "سيهات", "Sayhat", True, None),
    (102895, 2856, "safwa", "صفوى", "Safwa", False, None),
    (102888, 2856, "tarout", "تاروت", "Tarout", True, None),
    (102820, 2856, "al-ahsa", "الأحساء (الهفوف)", "Al-Ahsa (Hofuf)", False, None),
    (102831, 2856, "mubarraz", "المبرز", "Al Mubarraz", False, None),
    (102857, 2856, "hafar-al-batin", "حفر الباطن", "Hafar Al-Batin", False, None),
    (102825, 2856, "khafji", "الخفجي", "Khafji", True, None),
    (102805, 2856, "abqaiq", "بقيق", "Abqaiq", False, None),
    # Riyadh Region
    (102874, 2849, "riyadh", "الرياض", "Riyadh", False, None),
    (102826, 2849, "al-kharj", "الخرج", "Al Kharj", False, None),
    (149023, 2849, "diriyah", "الدرعية", "Diriyah", False, None),
    (None, 2849, "majmaah", "المجمعة", "Al Majma'ah", False, (25.9039, 45.3456)),
    (102847, 2849, "zulfi", "الزلفي", "Az Zulfi", False, None),
    (161643, 2849, "shaqra", "شقراء", "Shaqra", False, None),
    (102811, 2849, "afif", "عفيف", "Afif", False, None),
    # Makkah Region
    (102858, 2850, "jeddah", "جدة", "Jeddah", True, None),
    (102864, 2850, "makkah", "مكة المكرمة", "Makkah", False, None),
    (102884, 2850, "taif", "الطائف", "Taif", False, None),
    (102875, 2850, "rabigh", "رابغ", "Rabigh", True, None),
    # Madinah Region
    (102865, 2851, "madinah", "المدينة المنورة", "Madinah", False, None),
    (102892, 2851, "yanbu", "ينبع", "Yanbu", True, None),
    (102839, 2851, "alula", "العلا", "AlUla", False, None),
    # Qassim
    (102850, 2861, "buraydah", "بريدة", "Buraydah", False, None),
    (157032, 2861, "unaizah", "عنيزة", "Unaizah", False, None),
    (102841, 2861, "ar-rass", "الرس", "Ar Rass", False, None),
    (102817, 2861, "bukayriyah", "البكيرية", "Al Bukayriyah", False, None),
    # Asir
    (102804, 2853, "abha", "أبها", "Abha", False, None),
    (102861, 2853, "khamis-mushait", "خميس مشيط", "Khamis Mushait", False, None),
    (165525, 2853, "bisha", "بيشة", "Bisha", False, None),
    (157033, 2853, "muhayil", "محايل عسير", "Muhayil Asir", False, None),
    # Tabuk
    (102881, 2852, "tabuk", "تبوك", "Tabuk", False, None),
    (102889, 2852, "umluj", "أملج", "Umluj", True, None),
    (102838, 2852, "al-wajh", "الوجه", "Al Wajh", True, None),
    (102853, 2852, "duba", "ضباء", "Duba", True, None),
    (165526, 2852, "tayma", "تيماء", "Tayma", False, None),
    # Ha'il
    (148564, 2855, "hail", "حائل", "Ha'il", False, None),
    # Jazan
    (102859, 2858, "jazan", "جازان", "Jazan", True, None),
    (102894, 2858, "sabya", "صبيا", "Sabya", False, None),
    (102806, 2858, "abu-arish", "أبو عريش", "Abu Arish", False, None),
    (102897, 2858, "samtah", "صامطة", "Samtah", False, None),
    # Najran
    (102869, 2860, "najran", "نجران", "Najran", False, None),
    (157026, 2860, "sharurah", "شرورة", "Sharurah", False, None),
    # Al Bahah
    (102815, 2859, "al-baha", "الباحة", "Al Bahah", False, None),
    # Northern Borders
    (102842, 2854, "arar", "عرعر", "Arar", False, None),
    (102887, 2854, "turaif", "طريف", "Turaif", False, None),
    # Al Jouf
    (102877, 2857, "sakaka", "سكاكا", "Sakaka", False, None),
    (102872, 2857, "qurayyat", "القريات", "Qurayyat", False, None),
    (102898, 2857, "tabarjal", "طبرجل", "Tabarjal", False, None),

    # ---------------- UAE
    (12, 3396, "abu-dhabi", "أبوظبي", "Abu Dhabi", True, (24.4539, 54.3773)),
    (16, 3396, "al-ain", "العين", "Al Ain", False, None),
    (25, 3396, "ruwais", "الرويس", "Ruwais", True, None),
    (32, 3391, "dubai", "دبي", "Dubai", True, (25.2048, 55.2708)),
    (46, 3390, "sharjah", "الشارقة", "Sharjah", True, None),
    (36, 3390, "khor-fakkan", "خورفكان", "Khor Fakkan", True, None),
    (33, 3390, "kalba", "كلباء", "Kalba", True, None),
    (14, 3395, "ajman", "عجمان", "Ajman", True, None),
    (47, 3392, "umm-al-quwain", "أم القيوين", "Umm Al Quwain", True, (25.5647, 55.5552)),
    (43, 3394, "ras-al-khaimah", "رأس الخيمة", "Ras Al Khaimah", True, (25.7895, 55.9432)),
    (20, 3393, "fujairah", "الفجيرة", "Fujairah", True, None),
    (30, 3393, "dibba-al-fujairah", "دبا الفجيرة", "Dibba Al-Fujairah", True, None),

    # ---------------- Kuwait
    (65590, 976, "kuwait-city", "مدينة الكويت", "Kuwait City", True, None),
    (65593, 973, "hawalli", "حولي", "Hawalli", True, None),
    (65585, 973, "salmiya", "السالمية", "Salmiya", True, None),
    (65573, 975, "farwaniya", "الفروانية", "Farwaniya", False, None),
    (65572, 977, "ahmadi", "الأحمدي", "Ahmadi", False, None),
    (65574, 977, "fahaheel", "الفحيحيل", "Fahaheel", True, None),
    (65579, 977, "mangaf", "المنقف", "Mangaf", True, None),
    (65580, 977, "wafra", "الوفرة", "Wafra", False, None),
    (65577, 972, "jahra", "الجهراء", "Jahra", True, None),
    (65592, 974, "sabah-al-salem", "صباح السالم", "Sabah Al-Salem", False, None),

    # ---------------- Bahrain
    (9760, 1992, "manama", "المنامة", "Manama", True, None),
    (9753, 1995, "muharraq", "المحرق", "Muharraq", True, None),
    (9754, 1995, "al-hidd", "الحد", "Al Hidd", True, None),
    (9755, 1993, "riffa", "الرفاع", "Riffa", False, None),
    (9758, 1994, "hamad-town", "مدينة حمد", "Hamad Town", False, None),
    (9759, 1993, "isa-town", "مدينة عيسى", "Isa Town", False, None),
    (9761, 1992, "sitra", "سترة", "Sitra", True, None),

    # ---------------- Qatar
    (89864, 3181, "doha", "الدوحة", "Doha", True, None),
    (89861, 3177, "al-rayyan", "الريان", "Al Rayyan", False, None),
    (89859, 3179, "al-wakrah", "الوكرة", "Al Wakrah", True, None),
    (89868, 3179, "mesaieed", "مسيعيد", "Mesaieed", True, None),
    (89858, 3183, "al-khor", "الخور", "Al Khor", True, None),
    (None, 3182, "lusail", "لوسيل", "Lusail", True, (25.4200, 51.4900)),
    (89867, 3180, "al-shamal", "الشمال (مدينة الشمال)", "Al Shamal (Madinat ash Shamal)", True, None),
    (89870, 3184, "umm-salal", "أم صلال محمد", "Umm Salal Mohammed", False, None),
    (89865, 3178, "dukhan", "دخان", "Dukhan", True, None),

    # ---------------- Oman
    (79941, 3055, "muscat", "مسقط", "Muscat", True, None),
    (79945, 3055, "seeb", "السيب", "Seeb", True, None),
    (79951, 3057, "salalah", "صلالة", "Salalah", True, None),
    (79947, 3048, "sohar", "صحار", "Sohar", True, None),
    (79942, 3058, "nizwa", "نزوى", "Nizwa", False, None),
    (79930, 3058, "bahla", "بهلاء", "Bahla", False, None),
    (79949, 3054, "sur", "صور", "Sur", True, None),
    (79953, 3047, "ibri", "عبري", "Ibri", False, None),
    (79927, 3059, "buraimi", "البريمي", "Al Buraimi", False, None),
    (79938, 3052, "khasab", "خصب", "Khasab", True, None),
    (None, 3056, "duqm", "الدقم", "Duqm", True, (19.6625, 57.7046)),
    (79944, 3049, "rustaq", "الرستاق", "Rustaq", False, None),
    (79931, 3049, "barka", "بركاء", "Barka", True, None),
]


def main(src):
    states = json.load(open(os.path.join(src, "states.json"), encoding="utf-8"))
    states_by_id = {s["id"]: s for s in states}
    cities_src = {}
    for cc in ["SA", "AE", "KW", "BH", "QA", "OM"]:
        for c in json.load(open(os.path.join(src, f"cities_{cc}.json"), encoding="utf-8")):
            cities_src[c["id"]] = c

    out = {"attribution": {
        "name": "Countries States Cities Database (dr5hn)",
        "url": "https://github.com/dr5hn/countries-states-cities-database",
        "license": "ODbL-1.0",
        "note": "Arabic names reviewed by JAWAK editors; some coordinates corrected (coordSource=editorial).",
    }, "countries": [], "regions": [], "cities": []}

    iso_to_slug = {c[1]: c[0] for c in COUNTRIES}
    for slug, iso, ar, en, tz, style, capital in COUNTRIES:
        out["countries"].append({
            "slug": slug, "iso2": iso, "nameAr": ar, "nameArFull": COUNTRY_FULL_AR[iso],
            "nameEn": en, "timezone": tz, "cityUrlStyle": style, "capitalCity": capital,
        })

    for sid, (slug, ar, en) in REGIONS.items():
        s = states_by_id[sid]
        out["regions"].append({
            "slug": slug, "country": iso_to_slug[s["country_code"]], "nameAr": ar, "nameEn": en,
            "isoCode": s.get("iso3166_2"), "sourceId": sid,
        })

    seen = set()
    for cid, sid, slug, ar, en, coastal, override in CITIES:
        region_slug = REGIONS[sid][0]
        country = iso_to_slug[states_by_id[sid]["country_code"]]
        key = (country, slug)
        assert key not in seen, key
        seen.add(key)
        if cid is not None:
            c = cities_src[cid]
            assert c["state_id"] == sid, (slug, c["state_id"], sid)
            lat, lon = float(c["latitude"]), float(c["longitude"])
            tz = c.get("timezone")
            pop = c.get("population") or None
            source = "csc"
        else:
            lat, lon, tz, pop, source = None, None, None, None, "editorial"
        if override:
            lat, lon = override
            source = "editorial"
        out["cities"].append({
            "slug": slug, "country": country, "region": region_slug, "nameAr": ar, "nameEn": en,
            "lat": round(lat, 4), "lon": round(lon, 4), "coastal": coastal,
            "timezone": tz or next(c[4] for c in COUNTRIES if c[0] == country),
            "population": pop, "coordSource": source, "sourceId": cid,
        })

    # Region slugs must not collide with city slugs in the same country (they share URL space).
    for r in out["regions"]:
        assert (r["country"], r["slug"]) not in seen, ("region/city slug collision", r["slug"])

    dst = os.path.join(ROOT, "src", "data", "geo", "gulf.json")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("wrote", dst, len(out["countries"]), "countries", len(out["regions"]), "regions", len(out["cities"]), "cities")

    # SQL seed
    def q(v):
        if v is None:
            return "null"
        if isinstance(v, bool):
            return "true" if v else "false"
        if isinstance(v, (int, float)):
            return str(v)
        return "'" + str(v).replace("'", "''") + "'"

    lines = ["-- Generated by scripts/geo/build_geo.py — do not edit by hand.",
             "-- Source: Countries States Cities Database (ODbL-1.0), reviewed by JAWAK editors.", "begin;"]
    for c in out["countries"]:
        lines.append(
            "insert into public.countries (slug, iso2, name_ar, name_en, timezone, city_url_style, capital_city_slug) values "
            f"({q(c['slug'])},{q(c['iso2'])},{q(c['nameAr'])},{q(c['nameEn'])},{q(c['timezone'])},{q(c['cityUrlStyle'])},{q(c['capitalCity'])}) "
            "on conflict (slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en;")
    for r in out["regions"]:
        lines.append(
            "insert into public.regions (country_id, slug, name_ar, name_en, iso_code) "
            f"select id, {q(r['slug'])}, {q(r['nameAr'])}, {q(r['nameEn'])}, {q(r['isoCode'])} from public.countries where slug={q(r['country'])} "
            "on conflict (country_id, slug) do update set name_ar=excluded.name_ar, name_en=excluded.name_en;")
    for c in out["cities"]:
        lines.append(
            "insert into public.cities (region_id, country_id, slug, name_ar, name_en, location, coastal, timezone, population, coord_source) "
            f"select r.id, r.country_id, {q(c['slug'])}, {q(c['nameAr'])}, {q(c['nameEn'])}, "
            f"extensions.st_setsrid(extensions.st_makepoint({c['lon']}, {c['lat']}), 4326)::extensions.geography, "
            f"{q(c['coastal'])}, {q(c['timezone'])}, {q(c['population'])}, {q(c['coordSource'])} "
            f"from public.regions r join public.countries k on k.id=r.country_id where k.slug={q(c['country'])} and r.slug={q(c['region'])} "
            "on conflict (country_id, slug) do update set name_ar=excluded.name_ar, location=excluded.location, coastal=excluded.coastal;")
    lines.append("commit;")
    sql = os.path.join(ROOT, "supabase", "seed", "001_geo_seed.sql")
    os.makedirs(os.path.dirname(sql), exist_ok=True)
    with open(sql, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("wrote", sql)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/tmp/geo")

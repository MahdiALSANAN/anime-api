import { CITIES, COUNTRIES, REGIONS } from "@/lib/geo/data";
import type { City, Country, Region } from "@/lib/geo/types";
import { CATEGORIES, GROUPS } from "@/lib/places/categories";
import { containsPhrase, normalizeAr, stripArticle } from "./normalize";

/**
 * Rule-based query understanding for Arabic (Gulf dialect) and English.
 * Deterministic and offline: no AI is required for search to work.
 */

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  cafes: ["كافيه", "كافيهات", "كوفي", "كوفيات", "مقهى", "مقاهي", "قهوه", "cafe", "cafes", "coffee", "coffee shop"],
  restaurants: ["مطعم", "مطاعم", "اكل", "عشا", "غدا", "فطور", "restaurant", "restaurants", "food"],
  "family-restaurants": ["مطاعم عائليه", "مطعم عائلي"],
  "seaview-restaurants": ["مطاعم مطله على البحر", "مطعم مطل على البحر", "مطاعم بحريه"],
  "outdoor-seating": ["جلسات خارجيه", "جلسه خارجيه", "outdoor seating"],
  "bakeries-desserts": ["حلويات", "حلا", "مخبز", "مخابز", "دونات", "ايسكريم", "bakery", "dessert", "desserts"],
  beaches: ["شاطي", "شاطئ", "شواطي", "شواطئ", "بحر", "بلاج", "beach", "beaches", "sea"],
  corniche: ["كورنيش", "corniche", "waterfront"],
  gardens: ["حديقه", "حدائق", "garden", "gardens"],
  parks: ["منتزه", "منتزهات", "بارك", "park", "parks"],
  "nature-reserves": ["محميه", "محميات", "reserve"],
  mountains: ["جبل", "جبال", "mountain", "mountains", "hiking"],
  valleys: ["وادي", "اوديه", "wadi"],
  lakes: ["بحيره", "بحيرات", "lake"],
  "walking-tracks": ["ممشى", "مماشي", "مشي", "walk", "walking"],
  "cycling-tracks": ["دراجه", "دراجات", "سيكل", "cycling", "bike"],
  "amusement-parks": ["ملاهي", "مدينه العاب", "مدن العاب", "amusement", "theme park"],
  "water-parks": ["العاب مائيه", "water park"],
  bowling: ["بولينج", "بولنج", "bowling"],
  cinemas: ["سينما", "سينمات", "cinema", "movies"],
  "entertainment-centers": ["مركز ترفيهي", "مراكز ترفيه", "ترفيه", "entertainment"],
  "escape-rooms": ["غرف هروب", "غرفه هروب", "escape room"],
  sports: ["رياضه", "نادي", "sports", "gym"],
  "marine-activities": ["انشطه بحريه", "قوارب", "طلعه بحريه", "يخت", "غوص", "marina", "boat", "diving"],
  karting: ["كارتينج", "كارت", "karting"],
  adventure: ["مغامرات", "مغامره", "adventure"],
  playgrounds: ["العاب اطفال", "ملاعب اطفال", "playground"],
  hotels: ["فندق", "فنادق", "hotel", "hotels"],
  "serviced-apartments": ["شقق فندقيه", "شقه فندقيه", "apartments"],
  chalets: ["شاليه", "شاليهات", "chalet", "chalets"],
  resorts: ["منتجع", "منتجعات", "resort", "resorts"],
  campsites: ["مخيم", "مخيمات", "تخييم", "كشته", "كشتات", "camping", "camp"],
  istirahas: ["استراحه", "استراحات"],
  malls: ["مول", "مولات", "مجمع تجاري", "mall", "malls"],
  markets: ["سوق", "اسواق", "market"],
  "traditional-souqs": ["سوق شعبي", "اسواق شعبيه", "souq", "souk"],
  museums: ["متحف", "متاحف", "museum"],
  "historical-sites": ["معالم تاريخيه", "اثار", "اثري", "historic"],
  forts: ["قلعه", "قلاع", "حصن", "fort", "castle"],
  "heritage-sites": ["تراث", "تراثي", "تراثيه", "heritage"],
  "tourist-attractions": ["معالم سياحيه", "سياحه", "سياحي", "attractions"],
  "heritage-villages": ["قريه تراثيه", "قرى تراثيه"],
};

const GROUP_KEYWORDS: Record<string, string[]> = {
  family: ["عائلي", "عائليه", "للعائلات", "عائلات", "العائله", "اطفال", "عيال", "family", "kids"],
  friends: ["شباب", "اصدقاء", "اصحاب", "ربع", "الربع", "friends"],
};

const NEAR_ME = ["قريب مني", "قريبه مني", "قريبه", "بالقرب مني", "جنبي", "حولي مني", "near me", "nearby", "close to me"];
const INDOOR = ["داخلي", "داخليه", "مغلق", "مغلقه", "مكيف", "مكيفه", "بسبب الحر", "بسبب الحراره", "indoor"];
const OUTDOOR = ["خارجي", "خارجيه", "في الهواء الطلق", "outdoor"];
const SEA_VIEW = ["مطل على البحر", "مطله على البحر", "اطلاله بحريه", "على البحر", "sea view"];
const BEST = ["افضل", "احسن", "best", "top"];

interface Phrase<T> {
  norm: string;
  value: T;
}

function buildPhrases<T>(entries: [string, T][]): Phrase<T>[] {
  const out: Phrase<T>[] = [];
  for (const [text, value] of entries) {
    const n = normalizeAr(text);
    out.push({ norm: n, value });
    const s = stripArticle(n);
    if (s !== n) out.push({ norm: s, value });
  }
  // longest first so "مطاعم عائليه" beats "مطاعم"
  return out.sort((a, b) => b.norm.length - a.norm.length);
}

const categoryPhrases = buildPhrases(
  Object.entries(CATEGORY_KEYWORDS).flatMap(([slug, words]) => words.map((w) => [w, slug] as [string, string])),
);
const groupPhrases = buildPhrases(
  Object.entries(GROUP_KEYWORDS).flatMap(([slug, words]) => words.map((w) => [w, slug] as [string, string])),
);
const CITY_ALIASES: Record<string, string[]> = {
  "al-ahsa": ["الهفوف", "الحسا", "hofuf", "ahsa"],
  "ras-tanura": ["رحيمة", "Rahimah"],
  makkah: ["مكة", "mecca"],
  madinah: ["المدينة", "medina"],
  "kuwait-city": ["الكويت العاصمة"],
  "khamis-mushait": ["خميس"],
  "al-shamal": ["مدينة الشمال"],
};

const cityPhrases = buildPhrases<City>(
  CITIES.flatMap((c) => [
    [c.nameAr.replace(/\s*\(.*\)\s*/, ""), c] as [string, City],
    [c.nameEn.replace(/\s*\(.*\)\s*/, ""), c] as [string, City],
    [c.slug.replace(/-/g, " "), c] as [string, City],
    ...(CITY_ALIASES[c.slug] ?? []).map((a) => [a, c] as [string, City]),
  ]),
);
const regionPhrases = buildPhrases<Region>(
  REGIONS.flatMap((r) => [
    [r.nameAr.replace(/^(منطقة|محافظة|إمارة|بلدية|المنطقة)\s+/, ""), r],
    [r.nameAr, r],
    [r.nameEn, r],
  ]),
);
const countryPhrases = buildPhrases<Country>(
  COUNTRIES.flatMap((c) => [
    [c.nameAr, c],
    [c.nameArFull, c],
    [c.nameEn, c],
    [c.slug, c],
    ...(c.slug === "saudi" ? ([["السعوديه", c], ["المملكه", c], ["ksa", c]] as [string, Country][]) : []),
    ...(c.slug === "uae" ? ([["الامارات", c], ["emirates", c]] as [string, Country][]) : []),
    ...(c.slug === "oman" ? ([["عمان", c]] as [string, Country][]) : []),
  ]),
);

export interface ParsedQuery {
  raw: string;
  categories: string[];
  group?: string;
  city?: City;
  region?: Region;
  country?: Country;
  nearMe: boolean;
  indoor: boolean;
  outdoor: boolean;
  seaView: boolean;
  best: boolean;
  /** Text that wasn't understood as a modifier — used as a free-text name search. */
  remainder: string;
}

function take<T>(text: string, phrases: Phrase<T>[]): { value?: T; text: string } {
  for (const p of phrases) {
    if (p.norm.length >= 2 && containsPhrase(text, p.norm)) {
      return { value: p.value, text: ` ${text} `.replace(` ${p.norm} `, " ").trim() };
    }
  }
  return { text };
}

function takeAll(text: string, phrases: Phrase<string>[]): { values: string[]; text: string } {
  const values: string[] = [];
  let t = text;
  for (;;) {
    const r = take(t, phrases);
    if (!r.value) break;
    if (!values.includes(r.value)) values.push(r.value);
    t = r.text;
  }
  return { values, text: t };
}

function takeFlag(text: string, words: string[]): { hit: boolean; text: string } {
  for (const w of words.map(normalizeAr).sort((a, b) => b.length - a.length)) {
    if (containsPhrase(text, w)) return { hit: true, text: ` ${text} `.replace(` ${w} `, " ").trim() };
  }
  return { hit: false, text };
}

const STOP = new Set(["في", "فى", "ب", "من", "الى", "على", "عن", "مع", "ابي", "ابغى", "ابغا", "اريد", "وين", "اماكن", "مكان", "in", "at", "the", "a", "places", "place", "best"]);

export function parseQuery(raw: string): ParsedQuery {
  let t = normalizeAr(raw);
  const near = takeFlag(t, NEAR_ME);
  t = near.text;
  const sea = takeFlag(t, SEA_VIEW);
  t = sea.text;
  const indoor = takeFlag(t, INDOOR);
  t = indoor.text;
  const outdoor = takeFlag(t, OUTDOOR);
  t = outdoor.text;
  const best = takeFlag(t, BEST);
  t = best.text;

  const cats = takeAll(t, categoryPhrases);
  t = cats.text;
  const grp = take(t, groupPhrases);
  t = grp.text;
  const city = take(t, cityPhrases);
  t = city.text;
  const region = city.value ? { text: t, value: undefined } : take(t, regionPhrases);
  t = region.text;
  const country = take(t, countryPhrases);
  t = country.text;

  const categories = [...cats.values];
  if (sea.hit && categories.includes("restaurants")) {
    categories.splice(categories.indexOf("restaurants"), 1, "seaview-restaurants");
  }
  if (grp.value === "family" && categories.includes("restaurants")) {
    categories.splice(categories.indexOf("restaurants"), 1, "family-restaurants");
  }

  const remainder = t
    .split(" ")
    .filter((w) => w && !STOP.has(w))
    .join(" ");

  return {
    raw,
    categories,
    group: grp.value,
    city: city.value,
    region: region.value,
    country: country.value ?? (city.value ? COUNTRIES.find((c) => c.slug === city.value!.country) : undefined),
    nearMe: near.hit,
    indoor: indoor.hit,
    outdoor: outdoor.hit,
    seaView: sea.hit,
    best: best.hit,
    remainder,
  };
}

/** Category list to query for a parsed search (falls back to group categories / indoor set). */
export function categoriesFor(q: ParsedQuery): string[] {
  if (q.categories.length) return q.categories.slice(0, 3);
  if (q.group) return GROUPS.find((g) => g.slug === q.group)?.categories.slice(0, 3) ?? [];
  if (q.indoor) return ["malls", "entertainment-centers", "cinemas"];
  if (q.outdoor) return ["parks", "beaches", "walking-tracks"];
  return [];
}

export interface Suggestion {
  labelAr: string;
  query: string;
}

/** Autocomplete suggestions from local data (no API calls while typing). */
export function suggest(input: string, limit = 7): Suggestion[] {
  const n = normalizeAr(input);
  if (n.length < 2) return [];
  const out: Suggestion[] = [];
  const push = (s: Suggestion) => {
    if (!out.some((x) => x.query === s.query)) out.push(s);
  };
  const last = n.split(" ").pop()!;
  for (const cat of CATEGORIES) {
    const nameN = normalizeAr(cat.nameAr);
    if (nameN.includes(last) || stripArticle(nameN).startsWith(last)) push({ labelAr: `${cat.nameAr} قريبة مني`, query: `${cat.nameAr} قريبة مني` });
  }
  for (const c of CITIES) {
    const nameN = normalizeAr(c.nameAr);
    if (nameN.startsWith(last) || stripArticle(nameN).startsWith(last) || c.nameEn.toLowerCase().startsWith(last)) {
      const parsed = parseQuery(input);
      const cat = parsed.categories[0] ? CATEGORIES.find((x) => x.slug === parsed.categories[0]) : undefined;
      push(
        cat
          ? { labelAr: `${cat.nameAr} في ${c.nameAr}`, query: `${cat.nameAr} في ${c.nameAr}` }
          : { labelAr: `طقس وأماكن ${c.nameAr}`, query: c.nameAr },
      );
    }
  }
  return out.slice(0, limit);
}

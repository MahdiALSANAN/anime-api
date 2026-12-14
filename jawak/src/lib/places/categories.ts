import type { ActivityId } from "@/lib/scoring/types";

/**
 * Place taxonomy. Each category declares how to query each provider:
 *  - google.includedTypes → Places API (New) Nearby Search (only long-standing Table A types)
 *  - google.textQuery     → Places API (New) Text Search (Arabic query, location-restricted)
 *  - osm                  → OpenStreetMap Overpass tag filters (empty = not supported by OSM)
 * `environment` and `activity` drive weather suitability tags; nothing is assumed about a
 * specific place (e.g. a restaurant is only tagged for outdoor seating when the provider says so).
 */

export type Environment = "indoor" | "outdoor" | "mixed" | "unknown";

export type GroupId = "food" | "nature" | "entertainment" | "family" | "friends" | "lodging" | "shopping" | "culture";

export interface PlaceCategory {
  slug: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  environment: Environment;
  activity?: ActivityId;
  google: { includedTypes?: string[]; textQuery: string };
  osm: string[];
  /** Has its own indexable landing page under /places/[slug]. */
  landing?: boolean;
  descriptionAr?: string;
}

export interface PlaceGroup {
  slug: GroupId;
  nameAr: string;
  nameEn: string;
  icon: string;
  descriptionAr: string;
  categories: string[];
}

export const CATEGORIES: PlaceCategory[] = [
  // ---- food
  { slug: "cafes", nameAr: "كافيهات", nameEn: "Cafés", icon: "Coffee", environment: "unknown", activity: "outdoor_seating", google: { includedTypes: ["cafe", "coffee_shop"], textQuery: "كافيه" }, osm: ['["amenity"="cafe"]'], landing: true, descriptionAr: "كافيهات ومقاهي قريبة منك مع التقييمات وساعات العمل عند توفرها." },
  { slug: "restaurants", nameAr: "مطاعم", nameEn: "Restaurants", icon: "UtensilsCrossed", environment: "unknown", activity: "outdoor_seating", google: { includedTypes: ["restaurant"], textQuery: "مطعم" }, osm: ['["amenity"="restaurant"]'], landing: true, descriptionAr: "مطاعم قريبة مرتبة حسب المسافة أو التقييم." },
  { slug: "family-restaurants", nameAr: "مطاعم عائلية", nameEn: "Family restaurants", icon: "Users", environment: "unknown", google: { textQuery: "مطعم عائلي" }, osm: [] },
  { slug: "seaview-restaurants", nameAr: "مطاعم بإطلالة بحرية", nameEn: "Sea-view restaurants", icon: "Waves", environment: "unknown", google: { textQuery: "مطعم مطل على البحر" }, osm: [] },
  { slug: "outdoor-seating", nameAr: "جلسات خارجية", nameEn: "Outdoor seating", icon: "Armchair", environment: "outdoor", activity: "outdoor_seating", google: { textQuery: "كافيه جلسات خارجية" }, osm: ['["amenity"="cafe"]["outdoor_seating"="yes"]', '["amenity"="restaurant"]["outdoor_seating"="yes"]'] },
  { slug: "bakeries-desserts", nameAr: "مخابز وحلويات", nameEn: "Bakeries & desserts", icon: "CakeSlice", environment: "indoor", google: { includedTypes: ["bakery"], textQuery: "حلويات" }, osm: ['["shop"="bakery"]', '["shop"="pastry"]', '["shop"="confectionery"]', '["amenity"="ice_cream"]'] },

  // ---- nature & outdoors
  { slug: "beaches", nameAr: "شواطئ", nameEn: "Beaches", icon: "Umbrella", environment: "outdoor", activity: "beach", google: { textQuery: "شاطئ" }, osm: ['["natural"="beach"]', '["leisure"="beach_resort"]'], landing: true, descriptionAr: "شواطئ قريبة مع تقييم ملاءمة الطقس لزيارة البحر. لا يعني ذلك صلاحية السباحة — اتبع إرشادات الجهات المحلية." },
  { slug: "corniche", nameAr: "الكورنيش", nameEn: "Corniche", icon: "Sunset", environment: "outdoor", activity: "walking", google: { textQuery: "كورنيش" }, osm: ['["name"~"كورنيش|Corniche",i]["highway"]', '["name"~"كورنيش|Corniche",i]["leisure"]'] },
  { slug: "gardens", nameAr: "حدائق", nameEn: "Gardens", icon: "Flower2", environment: "outdoor", activity: "family_outing", google: { textQuery: "حديقة" }, osm: ['["leisure"="garden"]["name"]', '["leisure"="park"]["name"~"حديقة|garden",i]'], landing: true, descriptionAr: "حدائق قريبة للتنزه والمشي مع مؤشر ملاءمة الجو." },
  { slug: "parks", nameAr: "منتزهات", nameEn: "Parks", icon: "Trees", environment: "outdoor", activity: "family_outing", google: { includedTypes: ["park"], textQuery: "منتزه" }, osm: ['["leisure"="park"]["name"]'], landing: true, descriptionAr: "منتزهات ومساحات خضراء قريبة منك." },
  { slug: "nature-reserves", nameAr: "محميات طبيعية", nameEn: "Nature reserves", icon: "Leaf", environment: "outdoor", activity: "general", google: { textQuery: "محمية طبيعية" }, osm: ['["leisure"="nature_reserve"]["name"]', '["boundary"="protected_area"]["name"]'] },
  { slug: "mountains", nameAr: "جبال", nameEn: "Mountains", icon: "Mountain", environment: "outdoor", activity: "general", google: { textQuery: "جبل" }, osm: ['["natural"="peak"]["name"]'] },
  { slug: "valleys", nameAr: "أودية", nameEn: "Wadis", icon: "MountainSnow", environment: "outdoor", activity: "general", google: { textQuery: "وادي" }, osm: ['["natural"="valley"]["name"]'] },
  { slug: "lakes", nameAr: "بحيرات", nameEn: "Lakes", icon: "Droplets", environment: "outdoor", activity: "general", google: { textQuery: "بحيرة" }, osm: ['["natural"="water"]["water"="lake"]["name"]'] },
  { slug: "walking-tracks", nameAr: "أماكن المشي", nameEn: "Walking tracks", icon: "Footprints", environment: "outdoor", activity: "walking", google: { includedTypes: ["hiking_area"], textQuery: "ممشى" }, osm: ['["highway"~"footway|path"]["name"~"ممشى|walk",i]'] },
  { slug: "cycling-tracks", nameAr: "مسارات الدراجات", nameEn: "Cycling tracks", icon: "Bike", environment: "outdoor", activity: "cycling", google: { textQuery: "مسار دراجات" }, osm: ['["highway"="cycleway"]["name"]'] },

  // ---- entertainment
  { slug: "amusement-parks", nameAr: "مدن الألعاب", nameEn: "Amusement parks", icon: "FerrisWheel", environment: "mixed", activity: "general", google: { includedTypes: ["amusement_park"], textQuery: "مدينة ألعاب" }, osm: ['["tourism"="theme_park"]'] },
  { slug: "water-parks", nameAr: "ألعاب مائية", nameEn: "Water parks", icon: "Waves", environment: "outdoor", activity: "beach", google: { textQuery: "ألعاب مائية" }, osm: ['["leisure"="water_park"]'] },
  { slug: "bowling", nameAr: "بولينج", nameEn: "Bowling", icon: "CircleDot", environment: "indoor", google: { includedTypes: ["bowling_alley"], textQuery: "بولينج" }, osm: ['["leisure"="bowling_alley"]'] },
  { slug: "cinemas", nameAr: "سينما", nameEn: "Cinemas", icon: "Clapperboard", environment: "indoor", google: { includedTypes: ["movie_theater"], textQuery: "سينما" }, osm: ['["amenity"="cinema"]'] },
  { slug: "entertainment-centers", nameAr: "مراكز ترفيه", nameEn: "Entertainment centres", icon: "Gamepad2", environment: "indoor", google: { textQuery: "مركز ترفيهي" }, osm: ['["leisure"="amusement_arcade"]', '["leisure"="playground"]["indoor"="yes"]'] },
  { slug: "escape-rooms", nameAr: "غرف الهروب", nameEn: "Escape rooms", icon: "KeyRound", environment: "indoor", google: { textQuery: "غرفة هروب" }, osm: ['["leisure"="escape_game"]'] },
  { slug: "sports", nameAr: "أنشطة رياضية", nameEn: "Sports", icon: "Dumbbell", environment: "mixed", google: { textQuery: "مركز رياضي" }, osm: ['["leisure"="sports_centre"]["name"]'] },
  { slug: "marine-activities", nameAr: "أنشطة بحرية", nameEn: "Marine activities", icon: "Sailboat", environment: "outdoor", activity: "beach", google: { includedTypes: ["marina"], textQuery: "أنشطة بحرية" }, osm: ['["leisure"="marina"]', '["amenity"="boat_rental"]'] },
  { slug: "karting", nameAr: "كارتينج", nameEn: "Karting", icon: "Flag", environment: "outdoor", activity: "general", google: { textQuery: "كارتينج" }, osm: ['["sport"="karting"]'] },
  { slug: "adventure", nameAr: "أماكن المغامرات", nameEn: "Adventure", icon: "Compass", environment: "outdoor", activity: "general", google: { textQuery: "مغامرات" }, osm: [] },
  { slug: "playgrounds", nameAr: "ألعاب الأطفال", nameEn: "Playgrounds", icon: "Baby", environment: "mixed", activity: "family_outing", google: { textQuery: "ألعاب أطفال" }, osm: ['["leisure"="playground"]'] },

  // ---- lodging
  { slug: "hotels", nameAr: "فنادق", nameEn: "Hotels", icon: "Hotel", environment: "indoor", google: { includedTypes: ["hotel"], textQuery: "فندق" }, osm: ['["tourism"="hotel"]'], landing: true, descriptionAr: "فنادق قريبة مع التقييمات وروابط الاتجاهات. الأسعار والحجز عبر مواقع الفنادق أو منصات الحجز الرسمية." },
  { slug: "serviced-apartments", nameAr: "شقق فندقية", nameEn: "Serviced apartments", icon: "Building2", environment: "indoor", google: { textQuery: "شقق فندقية" }, osm: ['["tourism"="apartment"]'] },
  { slug: "chalets", nameAr: "شاليهات", nameEn: "Chalets", icon: "House", environment: "mixed", google: { textQuery: "شاليه" }, osm: ['["tourism"="chalet"]'], landing: true, descriptionAr: "شاليهات قريبة. تحقق من التوفر والأسعار مباشرة مع مزود الإقامة." },
  { slug: "resorts", nameAr: "منتجعات", nameEn: "Resorts", icon: "Palmtree", environment: "mixed", google: { textQuery: "منتجع" }, osm: ['["leisure"="resort"]'] },
  { slug: "campsites", nameAr: "مخيمات", nameEn: "Campsites", icon: "Tent", environment: "outdoor", activity: "camping", google: { includedTypes: ["campground"], textQuery: "مخيم" }, osm: ['["tourism"="camp_site"]'] },
  { slug: "istirahas", nameAr: "استراحات", nameEn: "Istirahas", icon: "TentTree", environment: "mixed", google: { textQuery: "استراحة" }, osm: [] },
  { slug: "seaview-lodging", nameAr: "إقامة مطلة على البحر", nameEn: "Sea-view stays", icon: "Waves", environment: "mixed", google: { textQuery: "فندق مطل على البحر" }, osm: [] },

  // ---- shopping
  { slug: "malls", nameAr: "مولات", nameEn: "Malls", icon: "ShoppingBag", environment: "indoor", google: { includedTypes: ["shopping_mall"], textQuery: "مول" }, osm: ['["shop"="mall"]'] },
  { slug: "markets", nameAr: "أسواق", nameEn: "Markets", icon: "Store", environment: "mixed", google: { textQuery: "سوق" }, osm: ['["amenity"="marketplace"]'] },
  { slug: "traditional-souqs", nameAr: "أسواق شعبية", nameEn: "Traditional souqs", icon: "Landmark", environment: "mixed", google: { textQuery: "سوق شعبي" }, osm: ['["amenity"="marketplace"]["name"~"سوق|souq|souk",i]'] },

  // ---- culture & tourism
  { slug: "museums", nameAr: "متاحف", nameEn: "Museums", icon: "Landmark", environment: "indoor", google: { includedTypes: ["museum"], textQuery: "متحف" }, osm: ['["tourism"="museum"]'] },
  { slug: "historical-sites", nameAr: "معالم تاريخية", nameEn: "Historical sites", icon: "Castle", environment: "outdoor", activity: "general", google: { textQuery: "معلم تاريخي" }, osm: ['["historic"~"monument|archaeological_site|ruins"]["name"]'] },
  { slug: "forts", nameAr: "قلاع وحصون", nameEn: "Forts & castles", icon: "Castle", environment: "outdoor", activity: "general", google: { textQuery: "قلعة" }, osm: ['["historic"~"fort|castle"]'] },
  { slug: "heritage-sites", nameAr: "مواقع تراثية", nameEn: "Heritage sites", icon: "Scroll", environment: "mixed", activity: "general", google: { textQuery: "موقع تراثي" }, osm: ['["heritage"]["name"]'] },
  { slug: "tourist-attractions", nameAr: "معالم سياحية", nameEn: "Attractions", icon: "Camera", environment: "mixed", activity: "general", google: { includedTypes: ["tourist_attraction"], textQuery: "معلم سياحي" }, osm: ['["tourism"~"attraction|viewpoint"]["name"]'] },
  { slug: "heritage-villages", nameAr: "قرى تراثية", nameEn: "Heritage villages", icon: "Home", environment: "outdoor", activity: "general", google: { textQuery: "قرية تراثية" }, osm: [] },
];

export const GROUPS: PlaceGroup[] = [
  { slug: "food", nameAr: "المطاعم والكافيهات", nameEn: "Food & cafés", icon: "Coffee", descriptionAr: "كافيهات ومطاعم وحلويات وجلسات خارجية.", categories: ["cafes", "restaurants", "family-restaurants", "seaview-restaurants", "outdoor-seating", "bakeries-desserts"] },
  { slug: "nature", nameAr: "الطبيعة والأماكن الخارجية", nameEn: "Nature & outdoors", icon: "Trees", descriptionAr: "شواطئ وحدائق ومنتزهات ومحميات وأماكن المشي.", categories: ["beaches", "corniche", "gardens", "parks", "nature-reserves", "mountains", "valleys", "lakes", "walking-tracks", "cycling-tracks"] },
  { slug: "entertainment", nameAr: "الأماكن الترفيهية", nameEn: "Entertainment", icon: "FerrisWheel", descriptionAr: "مدن ألعاب وألعاب مائية وبولينج وسينما وغرف هروب وأنشطة بحرية.", categories: ["amusement-parks", "water-parks", "bowling", "cinemas", "entertainment-centers", "escape-rooms", "sports", "marine-activities"] },
  { slug: "family", nameAr: "الأماكن العائلية", nameEn: "Family", icon: "Users", descriptionAr: "حدائق وألعاب أطفال ومطاعم عائلية ومراكز ترفيه وشواطئ.", categories: ["gardens", "playgrounds", "family-restaurants", "entertainment-centers", "beaches", "parks"] },
  { slug: "friends", nameAr: "أماكن الأفراد والأصدقاء", nameEn: "Friends & solo", icon: "UsersRound", descriptionAr: "كافيهات وبولينج وكارتينج ومغامرات وأماكن مشي وجلسات خارجية.", categories: ["cafes", "bowling", "karting", "adventure", "walking-tracks", "outdoor-seating", "escape-rooms"] },
  { slug: "lodging", nameAr: "الإقامة", nameEn: "Stays", icon: "BedDouble", descriptionAr: "فنادق وشقق فندقية وشاليهات ومنتجعات ومخيمات واستراحات.", categories: ["hotels", "serviced-apartments", "chalets", "resorts", "campsites", "istirahas", "seaview-lodging"] },
  { slug: "shopping", nameAr: "التسوق", nameEn: "Shopping", icon: "ShoppingBag", descriptionAr: "مولات وأسواق وأسواق شعبية.", categories: ["malls", "markets", "traditional-souqs"] },
  { slug: "culture", nameAr: "السياحة والثقافة", nameEn: "Culture & tourism", icon: "Landmark", descriptionAr: "متاحف ومعالم تاريخية وقلاع ومواقع وقرى تراثية.", categories: ["museums", "historical-sites", "forts", "heritage-sites", "tourist-attractions", "heritage-villages"] },
];

/** The quick "discover by activity" chips on the home page. */
export const ACTIVITY_CHIPS: { slug: string; labelAr: string; icon: string; href: string }[] = [
  { slug: "beach", labelAr: "بحر", icon: "Waves", href: "/places/beaches" },
  { slug: "walk", labelAr: "مشي", icon: "Footprints", href: "/places/walking-tracks" },
  { slug: "cafes", labelAr: "كافيهات", icon: "Coffee", href: "/places/cafes" },
  { slug: "restaurants", labelAr: "مطاعم", icon: "UtensilsCrossed", href: "/places/restaurants" },
  { slug: "family", labelAr: "عائلات", icon: "Users", href: "/places/family" },
  { slug: "friends", labelAr: "أصدقاء", icon: "UsersRound", href: "/places/friends" },
  { slug: "camping", labelAr: "تخييم", icon: "Tent", href: "/places/campsites" },
  { slug: "fun", labelAr: "ترفيه", icon: "FerrisWheel", href: "/places/entertainment" },
];

const bySlug = new Map(CATEGORIES.map((c) => [c.slug, c]));
const groupBySlug = new Map(GROUPS.map((g) => [g.slug, g]));

export function getCategory(slug: string): PlaceCategory | undefined {
  return bySlug.get(slug);
}

export function getGroup(slug: string): PlaceGroup | undefined {
  return groupBySlug.get(slug as GroupId);
}

export const INDOOR_CATEGORIES = CATEGORIES.filter((c) => c.environment === "indoor").map((c) => c.slug);
export const OUTDOOR_CATEGORIES = CATEGORIES.filter((c) => c.environment === "outdoor").map((c) => c.slug);

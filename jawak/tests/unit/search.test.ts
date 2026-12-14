import { describe, expect, it } from "vitest";
import { normalizeAr } from "@/lib/search/normalize";
import { categoriesFor, parseQuery, suggest } from "@/lib/search/parse";

describe("normalizeAr", () => {
  it("unifies alef/taa marbuta/ya and removes diacritics", () => {
    expect(normalizeAr("أفضلُ شاطئٍ في الخُبَر")).toBe("افضل شاطي في الخبر");
    expect(normalizeAr("مكة المكرّمة")).toBe("مكه المكرمه");
  });
});

describe("parseQuery (spec examples)", () => {
  it("كافيهات قريبة مني", () => {
    const q = parseQuery("كافيهات قريبة مني");
    expect(q.categories).toEqual(["cafes"]);
    expect(q.nearMe).toBe(true);
  });
  it("أفضل شاطئ في الخبر", () => {
    const q = parseQuery("أفضل شاطئ في الخبر");
    expect(q.categories).toEqual(["beaches"]);
    expect(q.city?.slug).toBe("khobar");
    expect(q.best).toBe(true);
  });
  it("أماكن عائلية في القطيف", () => {
    const q = parseQuery("أماكن عائلية في القطيف");
    expect(q.group).toBe("family");
    expect(q.city?.slug).toBe("qatif");
    expect(categoriesFor(q).length).toBeGreaterThan(0);
  });
  it("مطاعم مطلة على البحر", () => {
    const q = parseQuery("مطاعم مطلة على البحر");
    expect(q.categories).toEqual(["seaview-restaurants"]);
    expect(q.seaView).toBe(true);
  });
  it("أماكن داخلية بسبب الحرارة", () => {
    const q = parseQuery("أماكن داخلية بسبب الحرارة");
    expect(q.indoor).toBe(true);
    expect(categoriesFor(q)).toContain("malls");
  });
  it("شاليهات في البحرين", () => {
    const q = parseQuery("شاليهات في البحرين");
    expect(q.categories).toEqual(["chalets"]);
    expect(q.country?.slug).toBe("bahrain");
  });
  it("أماكن تخييم في السعودية", () => {
    const q = parseQuery("أماكن تخييم في السعودية");
    expect(q.categories).toEqual(["campsites"]);
    expect(q.country?.slug).toBe("saudi");
  });
  it("English: best cafes in Dubai", () => {
    const q = parseQuery("best cafes in Dubai");
    expect(q.categories).toEqual(["cafes"]);
    expect(q.city?.slug).toBe("dubai");
    expect(q.country?.slug).toBe("uae");
  });
  it("region names: كافيهات في الشرقية", () => {
    const q = parseQuery("كافيهات في الشرقية");
    expect(q.region?.slug).toBe("eastern");
  });
  it("unknown words stay as a free-text remainder", () => {
    const q = parseQuery("ستاربكس في الدمام");
    expect(q.city?.slug).toBe("dammam");
    expect(q.remainder).toBe("ستاربكس");
  });
});

describe("suggest", () => {
  it("suggests categories and cities while typing", () => {
    expect(suggest("كاف").some((s) => s.query.includes("كافيهات"))).toBe(true);
    expect(suggest("شواطئ الخ").some((s) => s.query === "شواطئ في الخبر")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { CITIES, COUNTRIES, getCity, nearbyCities, nearestCity, REGIONS } from "@/lib/geo/data";
import { formatDistanceAr, haversineKm, isInsideGcc, roundCoord } from "@/lib/geo/distance";
import { allGeoSubPaths, cityPath, resolveGeoPath } from "@/lib/geo/urls";

describe("geo catalogue", () => {
  it("covers the six GCC states with unique city slugs per country", () => {
    expect(COUNTRIES.map((c) => c.slug).sort()).toEqual(["bahrain", "kuwait", "oman", "qatar", "saudi", "uae"]);
    for (const c of COUNTRIES) {
      const slugs = CITIES.filter((x) => x.country === c.slug).map((x) => x.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
    for (const city of CITIES) {
      expect(REGIONS.some((r) => r.country === city.country && r.slug === city.region)).toBe(true);
      expect(isInsideGcc(city)).toBe(true);
    }
  });

  it("builds the example URLs from the spec", () => {
    expect(cityPath(getCity("saudi", "qatif")!)).toBe("/saudi/eastern/qatif");
    expect(cityPath(getCity("saudi", "dammam")!)).toBe("/saudi/eastern/dammam");
    expect(cityPath(getCity("saudi", "khobar")!)).toBe("/saudi/eastern/khobar");
    expect(cityPath(getCity("uae", "dubai")!)).toBe("/uae/dubai");
    expect(cityPath(getCity("kuwait", "kuwait-city")!)).toBe("/kuwait/kuwait-city");
    expect(cityPath(getCity("bahrain", "manama")!)).toBe("/bahrain/manama");
    expect(cityPath(getCity("qatar", "doha")!)).toBe("/qatar/doha");
    expect(cityPath(getCity("oman", "muscat")!)).toBe("/oman/muscat");
  });

  it("resolves every generated path and rejects unknown ones", () => {
    for (const { country, path } of allGeoSubPaths()) expect(resolveGeoPath(country, path).kind).not.toBe("none");
    expect(resolveGeoPath("saudi", ["riyadh-region", "qatif"]).kind).toBe("none"); // wrong region
    expect(resolveGeoPath("uae", ["nowhere"]).kind).toBe("none");
    expect(resolveGeoPath("mars", ["x"]).kind).toBe("none");
  });

  it("finds nearby cities by real distance (Qatif → Saihat, Safwa, Tarout, Dammam, Khobar)", () => {
    const near = nearbyCities(getCity("saudi", "qatif")!, 40, 10).map((n) => n.city.slug);
    for (const s of ["dammam", "khobar"]) expect(near).toContain(s);
    expect(nearestCity({ lat: 25.2048, lon: 55.2708 })?.city.slug).toBe("dubai");
  });
});

describe("distance helpers", () => {
  it("haversine is accurate enough (Dammam–Khobar ≈ 15–25 km)", () => {
    const d = haversineKm(getCity("saudi", "dammam")!, getCity("saudi", "khobar")!);
    expect(d).toBeGreaterThan(10);
    expect(d).toBeLessThan(30);
  });
  it("rounds coordinates to ~1 km for privacy/caching", () => {
    expect(roundCoord(26.56789)).toBe(26.57);
  });
  it("formats distances in Arabic", () => {
    expect(formatDistanceAr(0.32)).toBe("300 م");
    expect(formatDistanceAr(4.26)).toBe("4.3 كم");
    expect(formatDistanceAr(37.6)).toBe("38 كم");
  });
});

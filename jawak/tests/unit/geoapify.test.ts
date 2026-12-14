import { afterEach, describe, expect, it, vi } from "vitest";
import { getCategory } from "@/lib/places/categories";
import {
  GEOAPIFY_CATEGORIES,
  buildPlacesUrl,
  createGeoapifyProvider,
  geometryPoint,
  mapGeoapifyProperties,
} from "@/lib/places/providers/geoapify";

const cafe = {
  name: "Coffee Spot",
  name_international: { ar: "كوفي سبوت", en: "Coffee Spot" },
  street: "شارع الملك عبدالعزيز",
  city: "القطيف",
  lat: 26.56,
  lon: 50.01,
  categories: ["catering", "catering.cafe"],
  place_id: "51f07665660fc4024059dc0a96dfac6c4a40f00103f9",
  opening_hours: "Mo-Su 06:00-24:00",
  website: "https://example.com",
  contact: { phone: "+966 13 000 0000" },
  datasource: { sourcename: "openstreetmap", raw: { osm_type: "n", osm_id: 123, outdoor_seating: "yes" } },
};

afterEach(() => vi.unstubAllGlobals());

describe("geoapify mapping", () => {
  it("maps a feature to a Place without inventing fields", () => {
    const p = mapGeoapifyProperties(cafe, "cafes")!;
    expect(p.id).toBe(`geo:${cafe.place_id}`);
    expect(p.provider).toBe("geoapify");
    expect(p.name).toBe("كوفي سبوت");
    expect(p.typeLabel).toBe("كافيه");
    expect(p.address).toBe("شارع الملك عبدالعزيز، القطيف");
    expect(p.outdoorSeating).toBe(true);
    expect(p.mapsUri).toBe("https://www.openstreetmap.org/node/123");
    expect(p.rating).toBeUndefined();
    expect(p.priceLevel).toBeUndefined();
  });

  it("drops unnamed places or places without coordinates", () => {
    expect(mapGeoapifyProperties({ ...cafe, name: undefined, name_international: undefined })).toBeNull();
    expect(mapGeoapifyProperties({ ...cafe, lat: undefined })).toBeNull();
  });

  it("only maps to category slugs that exist", () => {
    for (const slug of Object.keys(GEOAPIFY_CATEGORIES)) expect(getCategory(slug), slug).toBeTruthy();
  });

  it("builds a circle filter with lon,lat order and caps the radius", () => {
    const url = new URL(buildPlacesUrl("KEY", { categories: ["catering.cafe"], lat: 26.5565, lon: 50.0087, radiusM: 100_000, limit: 500 }));
    expect(url.origin + url.pathname).toBe("https://api.geoapify.com/v2/places");
    expect(url.searchParams.get("filter")).toBe("circle:50.00870,26.55650,50000");
    expect(url.searchParams.get("bias")).toBe("proximity:50.00870,26.55650");
    expect(url.searchParams.get("limit")).toBe("100");
    expect(url.searchParams.get("conditions")).toBe("named");
  });

  it("finds a representative point from geometry", () => {
    expect(geometryPoint({ type: "Point", coordinates: [50, 26] })).toEqual({ lat: 26, lon: 50 });
    expect(geometryPoint({ type: "Polygon", coordinates: [[[50, 26], [52, 28]]] })).toEqual({ lat: 27, lon: 51 });
    expect(geometryPoint(undefined)).toBeUndefined();
  });
});

describe("geoapify provider", () => {
  it("is not configured without a key", () => {
    expect(createGeoapifyProvider(undefined).isConfigured()).toBe(false);
  });

  it("returns nearby places sorted by distance and applies the outdoor-seating filter", async () => {
    const indoor = { ...cafe, place_id: "aaaaaaaaaaaaaaaaaaaaaaaa", name: "Inside", name_international: undefined, lat: 26.6, datasource: { raw: {} } };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ features: [{ properties: indoor }, { properties: cafe }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const geo = createGeoapifyProvider("KEY");
    const all = await geo.nearby({ category: "cafes", center: { lat: 26.5565, lon: 50.0087 }, radiusKm: 10, rank: "distance", max: 5 });
    expect(all.map((p) => p.name)).toEqual(["كوفي سبوت", "Inside"]);
    const outdoor = await geo.nearby({ category: "outdoor-seating", center: { lat: 26.5565, lon: 50.0087 }, radiusKm: 10, rank: "distance", max: 5 });
    expect(outdoor.map((p) => p.name)).toEqual(["كوفي سبوت"]);
    const calledUrl = new URL(String((fetchMock.mock.calls[1] as unknown[])[0]));
    expect(calledUrl.searchParams.get("categories")).toBe("catering.cafe,catering.restaurant");
  });

  it("throws a PlacesError on HTTP errors so the service can fall back", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    await expect(
      createGeoapifyProvider("BAD").nearby({ category: "cafes", center: { lat: 26.5, lon: 50 }, radiusKm: 5, rank: "distance", max: 5 }),
    ).rejects.toThrow("[geoapify] HTTP 401");
  });

  it("rejects malformed details ids without calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await createGeoapifyProvider("KEY").details("geo:../../etc")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

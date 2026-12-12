import { describe, expect, it } from "vitest";
import seed from "../../data/seed/demo-restaurant.json";
import { migrateDemo } from "@/store/demo";

const old = (pack: string) => ({
  prefs: { locale: "en" },
  data: { ...seed, restaurant: { ...seed.restaurant, asset_pack: pack } },
});

describe("saved demo migration", () => {
  it("moves saves on the drawn studio pack to the photo pack (v3 → v4)", () => {
    const out = migrateDemo(old("studio"), 3);
    expect(out.data?.restaurant.asset_pack).toBe("photo");
    expect(out.prefs).toEqual({ locale: "en" });
  });

  it("keeps any other pack the restaurant chose", () => {
    expect(migrateDemo(old("flat-warm"), 3).data?.restaurant.asset_pack).toBe("flat-warm");
  });

  it("leaves current saves alone", () => {
    expect(migrateDemo(old("studio"), 4).data?.restaurant.asset_pack).toBe("studio");
  });

  it("restarts very old saves from the seed, keeping only preferences", () => {
    expect(migrateDemo(old("studio"), 1)).toEqual({ prefs: { locale: "en" } });
  });
});

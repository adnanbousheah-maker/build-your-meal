import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import seed from "../../data/seed/demo-restaurant.json";
import { RestaurantData } from "@/engine/types";
import { PackManifest } from "@/engine/pack";

const data = RestaurantData.parse(seed);
const manifest = PackManifest.parse(
  JSON.parse(readFileSync(`assets/packs/${data.restaurant.asset_pack}/manifest.json`, "utf8")),
);

describe("seed + asset pack contract", () => {
  it("parses with the data schema", () => {
    expect(data.restaurant.currency).toBe("JOD");
    expect(data.ingredients.length).toBeGreaterThan(20);
    expect(data.staff.length).toBeGreaterThan(0);
  });

  it("every ingredient image resolves in the pack manifest", () => {
    for (const i of data.ingredients) {
      for (const key of [i.asset, i.asset_top, i.asset_bottom].filter(Boolean) as string[]) {
        expect(manifest.burger[key] ?? manifest.drink[key], `${i.key} → ${key}`).toBeDefined();
      }
    }
  });

  it("every preset and burger recipe layer exists in the pack", () => {
    for (const p of data.presets) for (const l of p.layers) expect(manifest.burger[l], l).toBeDefined();
    for (const r of data.training.recipes)
      for (const l of r.layers ?? []) expect(manifest.burger[l.asset], l.asset).toBeDefined();
  });

  it("drink liquids, toppings and vessel exist in the pack", () => {
    const drink = data.builders.find((b) => b.kind === "fill")!;
    expect(Object.values(manifest.drink).some((d) => d.vessel === drink.vessel)).toBe(true);
    for (const s of drink.steps) {
      for (const k of [...(s.liquids ?? []), ...(s.toppings ?? [])]) expect(manifest.drink[k], k).toBeDefined();
    }
    for (const p of Object.values(data.drink_presets))
      for (const [liquid] of p.fills) expect(manifest.drink[liquid], liquid).toBeDefined();
  });

  it("staff are assigned to existing recipes", () => {
    const keys = new Set(data.training.recipes.map((r) => r.key));
    for (const s of data.staff) for (const a of s.assigned) expect(keys.has(a), `${s.key} → ${a}`).toBe(true);
  });

  it("has no pork anywhere (halal)", () => {
    const text = JSON.stringify(seed).toLowerCase();
    expect(text).not.toMatch(/\bpork\b|خنزير|(?<!beef )\bbacon\b/);
  });
});

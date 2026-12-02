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

  it("uses the studio pack, and every pack layer obeys the stacking contract", () => {
    expect(data.restaurant.asset_pack).toBe("studio");
    expect(manifest.canvas_width).toBe(400);
    const stage = data.builders[0]?.stage_asset;
    if (stage) expect(manifest.burger[stage], stage).toBeDefined();
    for (const [key, l] of Object.entries(manifest.burger)) {
      expect(l.base, key).toBeLessThanOrEqual(l.height);
      expect(l.stack_height, key).toBeLessThanOrEqual(l.base);
      const svg = readFileSync(`assets/packs/studio/${l.file}`, "utf8");
      expect(svg, key).toContain(`viewBox="0 0 400 ${l.height}"`);
    }
  });

  it("is burger-only for now (drinks parked in a test fixture)", () => {
    expect(data.builders.map((b) => b.kind)).toEqual(["stack"]);
    expect(Object.keys(data.drink_presets)).toEqual([]);
    expect(data.training.recipes.every((r) => r.builder === "burger")).toBe(true);
    expect(data.combos.some((c) => c.opens_builder)).toBe(false);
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

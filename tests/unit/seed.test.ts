import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import seed from "../../data/seed/demo-restaurant.json";
import { RestaurantData } from "@/engine/types";
import { PackManifest } from "@/engine/pack";

const data = RestaurantData.parse(seed);

/** [width, height] of a WebP file, from its header. */
function webpSize(b: Buffer): [number, number] {
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8L") {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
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

  it("uses the photo pack", () => {
    expect(data.restaurant.asset_pack).toBe("photo");
    expect(manifest.style).toBe("photo");
    const stage = data.builders[0]?.stage_asset;
    if (stage) expect(manifest.burger[stage], stage).toBeDefined();
  });

  it.each(["studio", "photo"])("every layer of the %s pack obeys the stacking contract", (id) => {
    const pack = PackManifest.parse(JSON.parse(readFileSync(`assets/packs/${id}/manifest.json`, "utf8")));
    expect(pack.canvas_width).toBe(400);
    for (const [key, l] of Object.entries(pack.burger)) {
      expect(l.base, key).toBeLessThanOrEqual(l.height);
      expect(l.stack_height, key).toBeLessThanOrEqual(l.base);
      const file = readFileSync(`assets/packs/${id}/${l.file}`);
      if (l.file.endsWith(".svg")) {
        expect(file.toString("utf8"), key).toContain(`viewBox="0 0 400 ${l.height}"`);
      } else {
        // Photos are 2x the canvas: 800 px wide, height × 2 tall; the small copy is 1x.
        expect(webpSize(file), key).toEqual([800, l.height * 2]);
        if (l.file_sm) expect(webpSize(readFileSync(`assets/packs/${id}/${l.file_sm}`)), key).toEqual([400, l.height]);
      }
    }
  });

  it("the photo pack has every layer the drawn pack has", () => {
    const studio = PackManifest.parse(JSON.parse(readFileSync("assets/packs/studio/manifest.json", "utf8")));
    expect(Object.keys(manifest.burger).sort()).toEqual(Object.keys(studio.burger).sort());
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

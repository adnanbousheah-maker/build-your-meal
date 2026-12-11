import { describe, expect, it } from "vitest";
import { KEYS_3D } from "@/components/burger3d/keys";
import { ingredientKeys } from "@/components/burger3d/ingredients";
import seed from "../../data/seed/demo-restaurant.json";
import presetShots from "@/components/burger3d/preset-shots.json";

describe("3D keys", () => {
  it("lists exactly the keys that have a 3D builder", () => {
    expect([...KEYS_3D].sort()).toEqual(ingredientKeys().sort());
  });

  it("covers every ingredient the demo menu uses", () => {
    const used = new Set<string>();
    const walk = (x: unknown) => {
      if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === "object") {
        const o = x as Record<string, unknown>;
        for (const k of ["asset", "asset_top", "asset_bottom"]) if (typeof o[k] === "string") used.add(o[k] as string);
        Object.values(o).forEach(walk);
      }
    };
    walk(seed);
    const missing = [...used].filter((k) => !KEYS_3D.includes(k));
    expect(missing).toEqual([]);
  });

  it("has a pre-rendered photo for every seed preset (run pnpm thumbs:3d)", () => {
    const shots = presetShots as Record<string, { url: string; aspect: number }>;
    for (const p of seed.presets) expect(shots[p.layers.join("|")], p.key).toBeTruthy();
  });
});

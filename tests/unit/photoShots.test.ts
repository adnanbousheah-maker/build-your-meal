import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import seed from "../../data/seed/demo-restaurant.json";
import SHOTS from "@/components/pack/photo-shots.json";
import { composedShot } from "@/lib/photoShots";
import { manifest as flatPack } from "./helpers";

const shots = SHOTS.shots as Record<string, string>;
const photoPack = { ...flatPack, pack_id: "photo" };

describe("pre-composed preset photos (tools/compose_photo_presets.py)", () => {
  it("exist for every seed preset, and the hero on its board", () => {
    const builder = seed.builders.find((b) => b.kind === "stack")!;
    const presets = seed.presets.filter((p) => p.builder === builder.key);
    const hero = presets.find((p) => p.badge) ?? presets[0]!;
    const want = [...presets.map((p) => p.layers.join("|")), [builder.stage_asset, ...hero.layers].join("|")];
    expect(Object.keys(shots).sort()).toEqual(want.sort());
  });

  it("have their files in the photo pack", () => {
    for (const base of Object.values(shots))
      for (const w of SHOTS.widths) expect(existsSync(`assets/packs/photo/${base}-${w}.webp`), `${base}-${w}`).toBe(true);
  });

  it("are used only for the photo pack, exact keys, and no restaurant photos", () => {
    const keys = Object.keys(shots)[0]!.split("|");
    expect(composedShot(photoPack, keys, {})?.srcSet).toMatch(/^\/packs\/photo\/presets\/.+-240\.webp 240w, .+-480\.webp 480w$/);
    expect(composedShot(flatPack, keys, {})).toBeNull();
    expect(composedShot(photoPack, keys.slice(1), {})).toBeNull();
    expect(composedShot(photoPack, keys, { [keys[0]!]: { url: "data:x" } })).toBeNull();
    expect(composedShot(null, keys, {})).toBeNull();
  });
});

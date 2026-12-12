import { describe, expect, it } from "vitest";
import { assetSrcSet, assetUrl, packBaseUrl, resolveBurgerAsset } from "@/engine/pack";
import { manifest } from "../helpers";

describe("asset resolution: key → override? → pack manifest → URL", () => {
  it("resolves pack files with their geometry", () => {
    const l = resolveBurgerAsset(manifest, "patty_beef")!;
    expect(l).toMatchObject({ key: "patty_beef", url: "/packs/flat-warm/burger/patty_beef.svg", base: 58, stack_height: 46 });
    expect(assetUrl(manifest, "espresso")).toBe("/packs/flat-warm/drink/espresso.svg");
    expect(packBaseUrl("my pack")).toBe("/packs/my%20pack/");
  });

  it("a restaurant photo overrides the image and, if given, the geometry", () => {
    const ov = { patty_beef: { url: "data:image/png;base64,AAA", base: 70, stack_height: 50, height: 80 } };
    expect(resolveBurgerAsset(manifest, "patty_beef", ov)).toMatchObject({ url: ov.patty_beef.url, base: 70, stack_height: 50, height: 80, category: "protein" });
    const urlOnly = { tomato: { url: "data:x" } };
    expect(resolveBurgerAsset(manifest, "tomato", urlOnly)).toMatchObject({ url: "data:x", base: 30, stack_height: 22 });
    expect(assetUrl(manifest, "tomato", urlOnly)).toBe("data:x");
  });

  it("a brand-new key can exist only as an override; unknown keys resolve to null", () => {
    expect(resolveBurgerAsset(manifest, "halloumi_fries", { halloumi_fries: { url: "data:y" } })).toMatchObject({
      url: "data:y",
      category: "extra",
      height: 60,
      base: 50,
      stack_height: 30,
    });
    expect(resolveBurgerAsset(manifest, "nope")).toBeNull();
    expect(assetUrl(manifest, "nope")).toBeNull();
  });

  it("photo packs offer a half-size copy through srcSet; overrides and SVG packs don't", () => {
    const photo = {
      ...manifest,
      pack_id: "photo",
      burger: { ...manifest.burger, tomato: { ...manifest.burger.tomato!, file: "burger/tomato.webp", file_sm: "burger/sm/tomato.webp" } },
    };
    const want = "/packs/photo/burger/sm/tomato.webp 400w, /packs/photo/burger/tomato.webp 800w";
    expect(resolveBurgerAsset(photo, "tomato")?.srcSet).toBe(want);
    expect(assetSrcSet(photo, "tomato")).toBe(want);
    expect(resolveBurgerAsset(photo, "tomato", { tomato: { url: "data:x" } })?.srcSet).toBeUndefined();
    expect(assetSrcSet(photo, "tomato", { tomato: { url: "data:x" } })).toBeUndefined();
    expect(resolveBurgerAsset(manifest, "patty_beef")?.srcSet).toBeUndefined();
  });
});

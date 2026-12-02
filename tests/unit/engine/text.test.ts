import { describe, expect, it } from "vitest";
import { cleanCustomerText, hasProfanity, normalizeAr } from "@/engine/text";
import { pick, formatPercent, intlLocale, currencyInfo } from "@/engine/i18n";
import { rng, pickOne, pickSome, hashSeed } from "@/engine/random";

describe("customer text", () => {
  it("trims, collapses and length-limits", () => {
    expect(cleanCustomerText("  برغر   أبو‏ سند  ")).toBe("برغر أبو سند");
    expect(cleanCustomerText("x".repeat(40))).toHaveLength(24);
    expect(cleanCustomerText("hello", 3)).toBe("hel");
  });
  it("masks profanity in English and Arabic (with prefixes, not inside words)", () => {
    expect(cleanCustomerText("big fucking burger")).toBe("big •••• burger");
    expect(hasProfanity("Shits")).toBe(true);
    expect(hasProfanity("وشرموطة")).toBe(true);
    expect(hasProfanity("يا عرص")).toBe(true);
    expect(hasProfanity("كسرة خبز")).toBe(false);
    expect(hasProfanity("Classic burger")).toBe(false);
    expect(normalizeAr("أَحْمَد ـ قهوة")).toBe("احمد  قهوه");
  });
});

describe("i18n + random helpers", () => {
  it("formats", () => {
    expect(pick({ ar: "", en: "" }, "ar")).toBe("");
    expect(formatPercent(0.34, "en")).toBe("34%");
    expect(intlLocale("en")).toBe("en-JO");
    expect(currencyInfo("XYZ")).toEqual({ code: "XYZ", minor: 2, symbol: { ar: "XYZ", en: "XYZ" } });
  });
  it("random helpers are deterministic", () => {
    const a = rng(1);
    const b = rng(1);
    expect([a(), a()]).toEqual([b(), b()]);
    expect(pickOne(rng(1), [])).toBeUndefined();
    expect(pickSome(rng(3), [1, 2, 3, 4], 2, 2)).toHaveLength(2);
    expect(hashSeed("abc")).toBe(hashSeed("abc"));
    expect(hashSeed("abc")).not.toBe(hashSeed("abd"));
  });
});

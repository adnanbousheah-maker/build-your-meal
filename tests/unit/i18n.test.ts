import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { money, pick, formatNumber } from "@/engine/i18n";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("messages", () => {
  it("ar and en have exactly the same keys", () => {
    expect(keys(en).sort()).toEqual(keys(ar).sort());
  });
  it("no empty strings", () => {
    for (const m of [ar, en]) {
      const flat = JSON.stringify(m);
      expect(flat).not.toContain('""');
    }
  });
});

describe("formatting", () => {
  it("uses Arabic-Indic digits in ar", () => {
    expect(formatNumber(142, "ar")).toBe("١٤٢");
    expect(formatNumber(142, "en")).toBe("142");
  });
  it("formats JOD with 3 decimals", () => {
    expect(money(3800, "JOD", 3, "en")).toBe("JOD 3.800");
    expect(money(3800, "JOD", 3, "ar")).toBe("٣٫٨٠٠ د.أ");
    expect(money(300, "JOD", 3, "en", { sign: true })).toBe("JOD +0.300");
    expect(money(1500, "JOD", 3, "en", { symbol: false })).toBe("1.500");
    expect(money(-500, "JOD", 3, "en")).toBe("JOD -0.500");
    expect(money(300, "JOD", 3, "ar", { sign: true })).toMatch(/\+٠٫٣٠٠ د\.أ$/);
  });
  it("formats 2-decimal currencies", () => {
    expect(money(350, "SAR", 2, "en")).toBe("SAR 3.50");
  });
  it("pick falls back to the other language", () => {
    expect(pick({ ar: "خس", en: "Lettuce" }, "en")).toBe("Lettuce");
    expect(pick({ ar: "خس", en: "" }, "en")).toBe("خس");
    expect(pick(undefined, "ar")).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import { contrast, onColor, readableOn, themeVars } from "@/lib/color";

describe("brand colours stay readable", () => {
  it("darkens a light brand colour for text on paper", () => {
    const c = readableOn("#F5B301", "#FFF8EE");
    expect(contrast(c, "#FFF8EE")).toBeGreaterThanOrEqual(4.5);
  });
  it("picks dark text on a light brand fill", () => {
    expect(onColor("#F5B301")).toBe("#2A1A12");
    expect(onColor("#C2410C")).toBe("#FFFFFF");
  });
  it("builds the theme variables", () => {
    const v = themeVars({ primary: "#C2410C", ink: "#2A1A12", paper: "#FFF8EE" });
    expect(v["--brand"]).toBe("#C2410C");
    expect(v["--brand-ink"]).toBe("#FFFFFF");
  });
});

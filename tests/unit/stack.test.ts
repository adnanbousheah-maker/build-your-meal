import { describe, expect, it } from "vitest";
import { stackGeometry, stackHeightCm } from "@/engine/stack";

describe("stack geometry", () => {
  it("places each layer's base on the current level", () => {
    const g = stackGeometry([
      { height: 40, base: 34, stack_height: 26 }, // board
      { height: 72, base: 70, stack_height: 60 }, // bun bottom
      { height: 66, base: 58, stack_height: 46 }, // patty
    ]);
    expect(g.placements.map((p) => p.bottom)).toEqual([-6, 24, 78]);
    expect(g.level).toBe(132);
    expect(g.minBottom).toBe(-6);
    expect(g.maxTop).toBe(144);
  });
  it("handles an empty stack", () => {
    expect(stackGeometry([])).toEqual({ placements: [], level: 0, minBottom: 0, maxTop: 0 });
  });
  it("converts level to cm (one canvas width ≈ one 11 cm bun)", () => {
    expect(stackHeightCm(144)).toBe(4);
    expect(stackHeightCm(400, 400, 11)).toBe(11);
  });
});

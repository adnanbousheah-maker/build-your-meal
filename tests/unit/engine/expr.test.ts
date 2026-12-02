import { describe, expect, it } from "vitest";
import { evaluate, ExprError, parse, test as check, validateExpr } from "@/engine/expr";

const items = [
  { key: "cheese_cheddar", asset: "cheese_cheddar", category: "cheese" },
  { key: "cheese_swiss", asset: "cheese_swiss", category: "cheese" },
  { key: "jalapeno", asset: "jalapeno", category: "veg" },
];

describe("expression language", () => {
  it("handles arithmetic and precedence", () => {
    expect(evaluate("1 + 2 * 3", { vars: {} })).toBe(7);
    expect(evaluate("(1 + 2) * 3", { vars: {} })).toBe(9);
    expect(evaluate("10 / 4 - 1", { vars: {} })).toBe(1.5);
    expect(evaluate("-x + 5", { vars: { x: 2 } })).toBe(3);
    expect(evaluate("4 / 0", { vars: {} })).toBe(0);
  });

  it("evaluates the seed's rules", () => {
    const vars = { free_delivery_threshold: 8000, subtotal: 7000 };
    expect(check("free_delivery_threshold - subtotal <= 1500 && subtotal < free_delivery_threshold", { vars })).toBe(true);
    expect(check("free_delivery_threshold - subtotal <= 1500 && subtotal < free_delivery_threshold", { vars: { ...vars, subtotal: 8200 } })).toBe(false);
    expect(check("count == 1", { vars: { count: 1 } })).toBe(true);
    expect(check("!has_combo", { vars: { has_combo: false } })).toBe(true);
    expect(check("!has_combo", { vars: { has_combo: true } })).toBe(false);
  });

  it("supports count(pred) and has(key) over items", () => {
    expect(evaluate("count(category=='cheese')", { vars: {}, items })).toBe(2);
    expect(evaluate("count()", { vars: {}, items })).toBe(3);
    expect(check("count(category=='cheese') >= 3", { vars: {}, items })).toBe(false);
    expect(check("has('jalapeno') && has(\"cheese_swiss\")", { vars: {}, items })).toBe(true);
    expect(check("has('sauce_spicy')", { vars: {}, items })).toBe(false);
    // `count` is also a plain variable when not called
    expect(check("count == 2", { vars: { count: 2 } })).toBe(true);
  });

  it("compares mixed types sensibly", () => {
    expect(evaluate("a == '3'", { vars: { a: 3 } })).toBe(true);
    expect(evaluate("a != 'x'", { vars: { a: "y" } })).toBe(true);
    expect(evaluate("a != 4", { vars: { a: "4" } })).toBe(false);
    expect(evaluate("true || false", { vars: {} })).toBe(true);
    expect(evaluate("t + 1", { vars: { t: true } })).toBe(2);
    expect(evaluate("s * 2", { vars: { s: "nope" } })).toBe(0);
    expect(evaluate("missing > 1", { vars: {} })).toBe(false);
    expect(evaluate("2 > 1 && 1 < 2 && 2 >= 2 && 1 <= 1", { vars: {} })).toBe(true);
    expect(evaluate(".5 + 1", { vars: {} })).toBe(1.5);
  });

  it("rejects anything outside the grammar (no eval)", () => {
    expect(() => parse("alert(1)")).toThrow(ExprError);
    expect(() => parse("a.b")).toThrow(ExprError);
    expect(() => parse("1 +")).toThrow(ExprError);
    expect(() => parse("'open")).toThrow(ExprError);
    expect(() => parse("(1 + 2")).toThrow(ExprError);
    expect(() => parse("1 2")).toThrow(ExprError);
    expect(() => parse(")")).toThrow(ExprError);
    expect(check("constructor(1)", { vars: {} })).toBe(false);
    expect(validateExpr("count >= 1")).toBeNull();
    expect(validateExpr("count >=")).toMatch(/unexpected/);
  });
});

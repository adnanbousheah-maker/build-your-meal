/**
 * Upsell rules from the menu data, evaluated with the safe expression
 * language. The engine returns which offers fire and the raw numbers for the
 * message placeholders ({price}, {saves}); the UI formats and shows them.
 */
import type { Catalog } from "./catalog";
import { test, type Item, type Value } from "./expr";
import type { UpsellRule } from "./types";

export type UpsellEvent =
  | { type: "step_completed"; step: string }
  | { type: "cart_changed" }
  | { type: "before_checkout" };

export interface UpsellOffer {
  rule: UpsellRule;
  /** Values for message placeholders, in minor units where money. */
  values: { price?: number; saves?: number };
}

export interface UpsellContext {
  vars: Record<string, Value>;
  items?: Item[];
  /** Rule keys already shown/declined in this session. */
  dismissed?: ReadonlySet<string>;
}

export function evaluateUpsells(cat: Catalog, event: UpsellEvent, ctx: UpsellContext): UpsellOffer[] {
  const vars: Record<string, Value> = {
    free_delivery_threshold: cat.data.restaurant.free_delivery_threshold,
    ...ctx.vars,
  };
  const offers: UpsellOffer[] = [];
  for (const rule of cat.data.upsell_rules) {
    if (rule.enabled === false || ctx.dismissed?.has(rule.key)) continue;
    if (rule.trigger.event !== event.type) continue;
    if (event.type === "step_completed" && rule.trigger.step && rule.trigger.step !== event.step) continue;
    if (!test(rule.trigger.when, { vars, items: ctx.items })) continue;
    offers.push({ rule, values: offerValues(cat, rule, vars) });
  }
  return offers;
}

/** Numbers behind an offer's message. */
export function offerValues(cat: Catalog, rule: UpsellRule, vars: Record<string, Value>): UpsellOffer["values"] {
  const values: UpsellOffer["values"] = {};
  const { action, value } = rule.offer;
  if (action === "set_count") {
    // price of the extra proteins: (target - current) × extra_price of the current protein
    const proteinKey = typeof vars.protein_key === "string" ? vars.protein_key : undefined;
    const protein =
      (proteinKey && cat.ingredients.get(proteinKey)) ||
      cat.data.ingredients.find((i) => i.category === "protein" && i.extra_price !== undefined);
    const current = typeof vars.count === "number" ? vars.count : 1;
    const extra = Math.max(0, Number(value) - current);
    values.price = (protein?.extra_price ?? 0) * extra;
  } else if (action === "suggest_item") {
    const side = cat.data.sides.find((s) => s.key === value);
    values.price = side?.price;
  } else if (action === "open_step") {
    const best = [...cat.data.combos].sort((a, b) => b.saves - a.saves)[0];
    values.saves = best?.saves;
    values.price = best?.price;
  }
  return values;
}

/** Replace {placeholders} in a message using a formatter for money values. */
export function fillMessage(message: string, values: UpsellOffer["values"], fmt: (minor: number) => string): string {
  return message.replace(/\{(price|saves)\}/g, (_, k: "price" | "saves") => {
    const v = values[k];
    return v === undefined ? "" : fmt(v);
  });
}

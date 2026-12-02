/**
 * Pure helpers for the admin editors (presets, training recipes, offers,
 * staff): layer insertion/reordering, expression variable checks, keys.
 */
import type { PackManifest } from "./pack";
import { parse } from "./expr";
import type { RestaurantData, UpsellRule } from "./types";

/* ------------------------------------------------------------------ layers */

/**
 * Where a newly picked layer goes: a bottom bun at the very bottom, a top bun
 * on top, anything else just under the top bun (or on top if there is none).
 */
export function insertIndex(manifest: PackManifest, assets: readonly string[], asset: string): number {
  const cat = manifest.burger[asset]?.category;
  if (cat === "bun_bottom") return 0;
  if (cat === "bun_top") return assets.length;
  const last = assets[assets.length - 1];
  return last && manifest.burger[last]?.category === "bun_top" ? assets.length - 1 : assets.length;
}

/** Move one item (returns a new array; out-of-range moves are no-ops). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) return [...list];
  const out = [...list];
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item as T);
  return out;
}

/** Layers a customer/trainee can place, in a sensible picking order. */
const PICK_ORDER = ["bun_bottom", "sauce", "veg", "protein", "cheese", "extra", "bun_top"];
export function pickableLayers(manifest: PackManifest, data: RestaurantData): string[] {
  const used = new Set<string>();
  for (const i of data.ingredients) {
    for (const a of [i.asset, i.asset_bottom, i.asset_top]) if (a && manifest.burger[a]) used.add(a);
  }
  const rank = (a: string) => {
    const r = PICK_ORDER.indexOf(manifest.burger[a]?.category ?? "");
    return r < 0 ? PICK_ORDER.length : r;
  };
  return [...used].sort((a, b) => rank(a) - rank(b));
}

/* ------------------------------------------------------------- expressions */

type Node = ReturnType<typeof parse>;

/** Fields of an item inside count(...) (they shadow variables there). */
export const ITEM_FIELDS = ["key", "asset", "category"] as const;

/** Variables a fun title's rule can use (see engine/titles.ts burgerVars). */
export const TITLE_VARS = ["protein_count", "stack_height_cm", "stack_level", "layer_count"] as const;

/** Variables each upsell trigger provides (always + free_delivery_threshold). */
export const UPSELL_VARS: Record<string, readonly string[]> = {
  step_completed: ["count", "protein_key"],
  cart_changed: ["subtotal"],
  before_checkout: ["has_combo", "subtotal"],
};

export function upsellVars(event: string): string[] {
  return [...(UPSELL_VARS[event] ?? []), "free_delivery_threshold"];
}

/**
 * Variable names the expression uses that are not in `known` (an unknown
 * name silently evaluates to 0, so editors warn about it). [] when it doesn't parse.
 */
export function unknownVariables(src: string, known: readonly string[]): string[] {
  let root: Node;
  try {
    root = parse(src);
  } catch {
    return [];
  }
  const out = new Set<string>();
  const walk = (n: Node, inCount: boolean) => {
    switch (n.t) {
      case "var":
        if (!known.includes(n.name) && !(inCount && (ITEM_FIELDS as readonly string[]).includes(n.name))) out.add(n.name);
        return;
      case "un":
        walk(n.arg, inCount);
        return;
      case "bin":
        walk(n.l, inCount);
        walk(n.r, inCount);
        return;
      case "call":
        n.args.forEach((a) => walk(a, inCount || n.fn === "count"));
        return;
      default:
        return;
    }
  };
  walk(root, false);
  return [...out];
}

/** Message placeholders an upsell can show ({price}, {saves}). */
export function upsellPlaceholders(rule: Pick<UpsellRule, "offer">): string[] {
  const a = rule.offer.action;
  if (a === "set_count" || a === "suggest_item") return ["price"];
  if (a === "open_step") return ["saves"];
  return [];
}

/** Placeholders used in a message that the rule can't fill. */
export function unknownPlaceholders(message: string, allowed: readonly string[]): string[] {
  const used = [...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
  return [...new Set(used.filter((p) => !allowed.includes(p)))];
}

/* -------------------------------------------------------------------- keys */

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}

/** A readable, unique key: slug of the English name (or `fallback`) + short random suffix. */
export function uniqueKey(name: string, existing: readonly string[], rand: () => number, fallback = "item"): string {
  const base = slugify(name) || fallback;
  for (let i = 0; i < 50; i++) {
    const suffix = Math.floor(rand() * 36 ** 4)
      .toString(36)
      .padStart(4, "0");
    const key = `${base}-${suffix}`;
    if (!existing.includes(key)) return key;
  }
  return `${base}-${existing.length + 1}`;
}

/* -------------------------------------------------------------- data edits */

/** Delete a training recipe and unassign it from every staff member. */
export function removeRecipe(data: RestaurantData, key: string): RestaurantData {
  return {
    ...data,
    training: { ...data.training, recipes: data.training.recipes.filter((r) => r.key !== key) },
    staff: data.staff.map((s) => ({ ...s, assigned: s.assigned.filter((k) => k !== key) })),
  };
}

/** How many staff members have a recipe assigned. */
export function assignedCount(data: RestaurantData, key: string): number {
  return data.staff.filter((s) => s.assigned.includes(key)).length;
}

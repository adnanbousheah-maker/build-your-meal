/** Fun titles ("Cheese Monster 🧀") from the menu data's rules. */
import type { Catalog } from "./catalog";
import { test } from "./expr";
import type { BurgerState } from "./stack";
import { burgerHeight, burgerItems, proteinCount } from "./stack";
import type { FunTitle } from "./types";

export function burgerVars(cat: Catalog, s: BurgerState) {
  const { cm, level } = burgerHeight(cat, s);
  const items = burgerItems(cat, s);
  return {
    vars: {
      protein_count: proteinCount(cat, s),
      stack_height_cm: cm,
      stack_level: level,
      layer_count: items.length,
    },
    items,
  };
}

/** All titles that match, in data order (the UI shows the first). */
export function funTitles(cat: Catalog, s: BurgerState): FunTitle[] {
  const scope = burgerVars(cat, s);
  return cat.data.fun_titles.filter((t) => test(t.when, scope));
}

export function funTitle(cat: Catalog, s: BurgerState): FunTitle | null {
  return funTitles(cat, s)[0] ?? null;
}

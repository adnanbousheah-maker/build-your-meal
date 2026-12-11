/**
 * The asset keys that have a 3D model, kept free of three.js so the first
 * page load can ask "is this drawable in 3D?" without downloading the 3D code.
 * A unit test checks this list matches the builders in ingredients.ts.
 */
export const KEYS_3D: readonly string[] = [
  "bun_sesame_top", "bun_brioche_top", "bun_black_top",
  "bun_sesame_bottom", "bun_brioche_bottom", "bun_black_bottom",
  "patty_beef", "patty_chicken_crispy", "patty_veggie",
  "cheese_cheddar", "cheese_swiss", "cheese_mozzarella", "cheese_halloumi",
  "lettuce", "tomato", "onion", "jalapeno", "pickles", "mushroom",
  "beef_bacon", "egg", "onion_rings_fried", "avocado",
  "board", "wrap_paper",
  "sauce_ketchup", "sauce_mayo", "sauce_garlic", "sauce_bbq", "sauce_spicy", "sauce_mustard", "sauce_house",
];

const set = new Set(KEYS_3D);
export function has3D(key: string): boolean {
  return set.has(key);
}

/** Ingredient thumbnails rendered ahead of time (scripts/render-3d-thumbs.mjs). */
export function thumbUrl(key: string): string {
  return `/3d/${key}.webp`;
}

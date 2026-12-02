/**
 * Data contract of the demo, derived from data/seed/demo-restaurant.json.
 * The same schema validates the seed, the persisted store and "Import JSON".
 * Pure: no React, no I/O.
 */
import { z } from "zod";

export const LOCALES = ["ar", "en"] as const;
export const Locale = z.enum(LOCALES);
export type Locale = z.infer<typeof Locale>;

/** A bilingual text. Every user-facing string in data exists in both. */
export const I18nText = z.object({ ar: z.string(), en: z.string() });
export type I18nText = z.infer<typeof I18nText>;

/** Money is always an integer in the currency's minor unit (JOD: 1.250 = 1250). */
export const Money = z.number().int();

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const Restaurant = z.object({
  slug: z.string(),
  name: I18nText,
  tagline: I18nText.default({ ar: "", en: "" }),
  branch: I18nText.default({ ar: "", en: "" }),
  /** Uploaded logo as a data URL, or null for the default mark. */
  logo: z.string().nullable().default(null),
  currency: z.string().min(3).max(3),
  currency_minor_units: z.number().int().min(0).max(3),
  default_locale: Locale.default("ar"),
  locales: z.array(Locale).default(["ar", "en"]),
  asset_pack: z.string(),
  theme: z.object({
    primary: HexColor,
    ink: HexColor.default("#2A1A12"),
    paper: HexColor.default("#FFF8EE"),
  }),
  free_delivery_threshold: Money.default(0),
});
export type Restaurant = z.infer<typeof Restaurant>;

export const Ingredient = z.object({
  key: z.string(),
  /** Asset key in the pack manifest (single-layer ingredients). */
  asset: z.string().optional(),
  /** Buns are two layers. */
  asset_top: z.string().optional(),
  asset_bottom: z.string().optional(),
  category: z.string(),
  price: Money,
  extra_price: Money.optional(),
  name: I18nText,
  hidden: z.boolean().optional(),
});
export type Ingredient = z.infer<typeof Ingredient>;

const LevelOption = z.object({ key: z.string(), ar: z.string(), en: z.string() });

export const BuilderStep = z.object({
  key: z.string(),
  title: I18nText,
  type: z.string().optional(),
  categories: z.array(z.string()).optional(),
  min: z.number().int().optional(),
  max: z.number().int().optional(),
  default: z.array(z.string()).optional(),
  count: z
    .object({
      min: z.number().int(),
      max: z.number().int(),
      labels: z.object({ ar: z.array(z.string()), en: z.array(z.string()) }),
    })
    .optional(),
  doneness: z
    .object({ applies_to: z.array(z.string()), options: z.array(LevelOption) })
    .optional(),
  options: z.array(z.union([z.string(), LevelOption])).optional(),
  liquids: z.array(z.string()).optional(),
  toppings: z.array(z.string()).optional(),
  price_each: Money.optional(),
  only_for: z.array(z.string()).optional(),
});
export type BuilderStep = z.infer<typeof BuilderStep>;

export const Builder = z.object({
  key: z.string(),
  kind: z.enum(["stack", "fill", "radial"]),
  name: I18nText,
  base_price: Money,
  stage_asset: z.string().optional(),
  vessel: z.string().optional(),
  steps: z.array(BuilderStep),
  auto_stack_order: z.array(z.string()).optional(),
});
export type Builder = z.infer<typeof Builder>;

export const DrinkPreset = z.object({
  name: I18nText,
  price: Money,
  fills: z.array(z.tuple([z.string(), z.number()])),
  ice: z.string().optional(),
  toppings: z.array(z.string()).optional(),
});
export type DrinkPreset = z.infer<typeof DrinkPreset>;

export const Combo = z.object({
  key: z.string(),
  name: I18nText,
  price: Money,
  saves: Money.default(0),
  opens_builder: z.string().optional(),
});
export type Combo = z.infer<typeof Combo>;

export const Preset = z.object({
  key: z.string(),
  builder: z.string(),
  name: I18nText,
  badge: I18nText.optional(),
  /** Asset keys, bottom to top. */
  layers: z.array(z.string()),
});
export type Preset = z.infer<typeof Preset>;

export const UpsellRule = z.object({
  key: z.string(),
  trigger: z.object({ event: z.string(), step: z.string().optional(), when: z.string() }),
  offer: z.object({ action: z.string(), value: z.union([z.string(), z.number()]) }),
  message: I18nText,
  enabled: z.boolean().optional(),
});
export type UpsellRule = z.infer<typeof UpsellRule>;

export const FunTitle = z.object({ key: z.string(), when: z.string(), title: I18nText });
export type FunTitle = z.infer<typeof FunTitle>;

export const Side = z.object({ key: z.string(), name: I18nText, price: Money });
export type Side = z.infer<typeof Side>;

export const TrainingLevel = z.object({
  key: z.string(),
  name: I18nText,
  recipe_visible: z.boolean(),
  timer: z.boolean(),
  pass_score: z.number(),
  hints: z.number().int().optional(),
  orders: z.number().int().optional(),
  seconds_per_order: z.number().int().optional(),
  modifiers: z.boolean().optional(),
});

export type TrainingLevel = z.infer<typeof TrainingLevel>;

export const StackRecipeLayer = z.object({
  asset: z.string(),
  qty: z.number().int().min(1),
  tip: I18nText.optional(),
});

export const DrinkRecipeStep = z.object({
  do: z.enum(["fill", "add", "top"]),
  liquid: z.string().optional(),
  ml: z.number().optional(),
  tolerance_ml: z.number().optional(),
  item: z.string().optional(),
  level: z.string().optional(),
  tip: I18nText.optional(),
});

export const TrainingRecipe = z.object({
  key: z.string(),
  builder: z.string(),
  name: I18nText,
  layers: z.array(StackRecipeLayer).optional(),
  steps: z.array(DrinkRecipeStep).optional(),
});
export type TrainingRecipe = z.infer<typeof TrainingRecipe>;

export const RushModifier = z.object({
  key: z.string(),
  label: I18nText,
  remove: z.array(z.string()).optional(),
  add: z.array(z.object({ asset: z.string(), after: z.string().optional() })).optional(),
  set: z.record(z.string(), z.string()).optional(),
});
export type RushModifier = z.infer<typeof RushModifier>;

export const Training = z.object({
  levels: z.array(TrainingLevel),
  scoring: z.object({
    correct_layer: z.number(),
    wrong_order: z.number(),
    wrong_qty: z.number(),
    missing: z.number(),
    extra: z.number(),
    hint_used: z.number(),
    time_bonus_per_sec_left: z.number(),
  }),
  recipes: z.array(TrainingRecipe),
  rush_modifiers: z.array(RushModifier),
});
export type Training = z.infer<typeof Training>;

export const StaffRole = z.enum(["chef", "barista", "cashier", "new", "manager"]);
export const StaffProfile = z.object({
  key: z.string(),
  name: I18nText,
  role: StaffRole,
  shift: I18nText.default({ ar: "", en: "" }),
  /** Training recipe keys assigned by the manager. */
  assigned: z.array(z.string()),
});
export type StaffProfile = z.infer<typeof StaffProfile>;

/** Everything the restaurant can edit from the dashboard. */
export const RestaurantData = z.object({
  restaurant: Restaurant,
  ingredients: z.array(Ingredient),
  builders: z.array(Builder),
  drink_presets: z.record(z.string(), DrinkPreset),
  combos: z.array(Combo),
  presets: z.array(Preset),
  upsell_rules: z.array(UpsellRule),
  fun_titles: z.array(FunTitle),
  training: Training,
  sides: z.array(Side),
  staff: z.array(StaffProfile).default([]),
});
export type RestaurantData = z.infer<typeof RestaurantData>;

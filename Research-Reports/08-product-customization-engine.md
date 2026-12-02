# Report 08 — Universal Product Customization Engine

One engine for burgers, coffee, cold drinks, sides, desserts and combos. No burger- or
coffee-specific code in the core: product families differ only in **data** and in the **renderer**
chosen to draw them.

## 1. What exists today (audit summary)

| Model | Where | Strengths | Limits |
|---|---|---|---|
| Option groups `single/multi`, `required`, `max`, included defaults, price per choice | Crust & Crave (MIT) | Included defaults are free; config key for cart merge; validation | No min, no quantities, no rules, no ingredients, visuals hard-coded |
| ModifierGroup `{minSelect, maxSelect, required}` + Option `{priceDelta}` | Elitale (AGPL), Smart Menu (proprietary) | Proper min/max/required | Decimal money; no conditions; no visuals; Smart Menu adds reusable templates |
| Variants (price replace) + flat add-ons | Thaliq | Simple, server-repriced | No groups/limits |
| Choice questions + free-text remove/add/substitute | Satisfecho | Kitchen-friendly modifiers | Not priced, not structured |
| option_groups `{min, max}` + variants (display) | AtlasQR (MIT) | Clean schema | No ordering/pricing |
| **Stack + fill engine, asset-pack geometry, rule language, training scorer** | **This repository** (`src/engine`) | Data-driven visuals, auto stack order, protein counts, drink layering, integer money, safe rules, 82 tests | Step model specific to the seed; needs generalised groups, variants and recipes |

**Conclusion:** generalise our engine with the best ideas above (included defaults, min/max/required,
templates, structured remove/add/substitute) and add variants, recipes and rules.

## 2. Core concepts

```
Product ──< VariantAxis (size, temperature, vessel)   → Variant (price, default)
   │
   ├──< ModifierGroup (selection, min, max, free_qty, rules, display, renderer slot)
   │        └──< ModifierOption (price, ingredient, asset, qty limits, availability)
   ├── BaseRecipe (ingredients + quantities, per variant)
   ├── Renderer (stack | fill | radial | card) + asset pack keys
   └── Rules (conditions → effects)

Combo ──< Slot (eligible products/groups, upgrade prices)
```

### 2.1 Product

| Field | Meaning |
|---|---|
| `type` | `simple` (fries, croissant) or `configurable` |
| `family` | free label for admins (burger, espresso_drink, smoothie…) — **no code branches on it** |
| `renderer` | how it is drawn: `stack` (burgers, sandwiches), `fill` (drinks), `radial` (pizza, bowls), `card` (photo only) |
| `base_price` | integer minor units, used when there are no variants |
| `variant_axes` | e.g. `size: S/M/L`, `temperature: hot/iced` |
| `groups` | ordered modifier groups (= builder steps) |
| `recipe` | base ingredients per variant (for kitchen, inventory and training) |

### 2.2 Variants

A variant is a combination of axis values (`M + iced`). Each variant may set its **price**, its
**vessel/asset** (paper cup vs tall glass), its **capacity** (ml) and **recipe quantities**
(2 shots in M, 3 in L). Unavailable combinations are simply absent (no "hot frappé").

### 2.3 Modifier groups

| Field | Meaning |
|---|---|
| `selection` | `single` (radio), `multi` (checkboxes), `quantity` (steppers per option, e.g. pumps, shots) |
| `min` / `max` | limits on total selections or total quantity |
| `required` | must satisfy `min ≥ 1` |
| `free_qty` | first N selections included (e.g. "2 sauces free, then +0.100 each") |
| `defaults` | preselected options (free if `included: true`) — "comes with lettuce and tomato" |
| `removable_defaults` | defaults can be removed ("no onion") — produces a structured *remove* |
| `max_per_option` | e.g. max 3 of the same sauce |
| `display` | `tiles`, `chips`, `segmented`, `slider` (sweetness), `stepper` (shots), `toggle` (decaf) |
| `slot` | where the renderer places selections (stack band, fill kind, topping, rim) |
| `template_id` | reuse across products (Smart Menu idea): "Milk choice", "Syrups", "Sauces" |

### 2.4 Modifier options

| Field | Meaning |
|---|---|
| `price` | delta in minor units; or `price_by_variant` (oat milk +0.250 in S, +0.350 in L) |
| `action` | `add` (default), `remove` (of a default), `substitute` (replace an ingredient) |
| `ingredient` | link to inventory ingredient + quantity per unit (and per variant) |
| `asset` | asset key in the pack (layer, liquid colour, topping) |
| `fill` | for liquids: `kind` (`base`, `shot`, `syrup`, `foam`, `ice`), `ml` per unit |
| `availability` | branch list, time windows, "86" flag |
| `tags` | allergens, dietary (vegan, gluten-free), spicy level |

### 2.5 Rules (conditions → effects)

Written in the **same safe expression language** the demo already uses (no `eval`):

| Rule | Condition | Effect |
|---|---|---|
| Milk only for milk drinks | `!recipe.has('milk')` | hide group `milk` |
| Extra shots only for espresso drinks | `!recipe.has('espresso')` | hide group `shots` |
| Iced needs an ice level | `variant.temperature == 'iced'` | require group `ice`, default `normal` |
| No foam on iced | `variant.temperature == 'iced'` | hide options `foam:*` |
| Oat milk surcharge by size | — | `price_by_variant` (no rule needed) |
| Double patty needs a bigger bun? | `count(category=='protein') >= 3` | disable `bun_mini` with reason |
| Two sauces free | — | group `free_qty: 2` |
| Spicy warning | `has('jalapeno') && has('sauce_spicy')` | show badge "🔥 hot" |

Effects: `hide`, `disable(reason)`, `require`, `set_default`, `cap_max`, `add_price`,
`show_badge`, `upsell(message)`.

### 2.6 Combos / meals

`Combo { slots: [ {key: 'main', eligible: products in category burgers},
{key: 'side', eligible: [fries, onion_rings], default: fries},
{key: 'drink', eligible: drinks where size == 'M', upgrade: {size L: +0.250}} ], price, saves }`.
Each slot holds a full configuration of its product; the combo price replaces the slot items'
base prices; extras inside slots are still charged.

## 3. Engine functions (pure TypeScript, shared by browser and server)

| Function | Output |
|---|---|
| `resolve(product, config, ctx)` | applies rules → visible groups/options, defaults, disabled reasons |
| `validate(product, config)` | list of issues (missing required, over max, unavailable option, invalid variant) |
| `price(product, config, menuVersion)` | lines (base/variant, options, free quantities applied), subtotal in minor units |
| `canonicalKey(config)` | stable key to merge identical cart lines |
| `describe(product, config, locale)` | human summary: "Large iced oat latte · 3 shots · 1 vanilla · light ice" |
| `toTicket(product, config)` | kitchen/bar lines per **station** (grill, fry, espresso bar, cold bar) with removes/subs highlighted |
| `toRecipe(product, config)` | ordered build steps with quantities (training mode, inventory depletion) |
| `render(product, config, pack)` | renderer-specific scene: stack layers with geometry, glass fills with ml bands, toppings |
| `score(recipe, attempt)` | training score (already implemented for stack and fill) |

Every function is deterministic and side-effect free. The server calls `validate` + `price` against
the **published menu version** for every order (the client total is display only).

## 4. Renderers

| Renderer | Used for | Data it needs | Status in our repo |
|---|---|---|---|
| `stack` | burgers, sandwiches, wraps (layers) | per asset `height`, `base`, `stack_height`; auto stack order by slot | ✅ implemented (geometry, auto order, protein count, height) |
| `fill` | coffee, tea, juices, smoothies, mojitos | vessel interior polygon + capacity per variant; liquid colour; fill kinds (syrup sinks, shot floats, foam on top, ice overlay) | ✅ implemented (base presets, syrups, shots, capacity clamp) — extend with variants/sizes, foam, milk choice |
| `radial` | pizza, bowls, salads | placement `layer` vs `scatter`, density, halves | 🟡 designed (ARCHITECTURE.md), not built |
| `card` | fries, desserts, simple items | photo | trivial |

Visual assets resolve through the pack manifest with tenant overrides (`asset key → override? →
pack → URL`), so a restaurant can upload its own photos without code changes.

## 5. Data model (tables)

```
products(id, tenant_id, type, family, renderer, base_price, category_id, names{ar,en}, status)
variant_axes(id, product_id, key, names) ; variant_axis_values(id, axis_id, key, names, sort)
variants(id, product_id, axis_values jsonb, price, vessel_asset, capacity_ml, is_default, available)
modifier_groups(id, tenant_id, template_id?, key, names, selection, min, max, free_qty,
                max_per_option, display, slot, sort)
product_modifier_groups(product_id, group_id, sort, overrides jsonb)
modifier_options(id, group_id, key, names, action, price, price_by_variant jsonb,
                 ingredient_id?, ingredient_qty, asset_key, fill jsonb, tags, available)
option_defaults(product_id, option_id, qty, included bool, removable bool)
rules(id, tenant_id, product_id?, when text, effect jsonb, sort, enabled)
ingredients(id, tenant_id, names, unit, cost_per_unit, stock_item_id?)
recipes(id, product_id, variant_id?) ; recipe_lines(recipe_id, ingredient_id, qty, step, station, tip{ar,en})
combos(id, tenant_id, names, price, saves) ; combo_slots(id, combo_id, key, eligible jsonb, default jsonb, upgrades jsonb)
order_items(order_id, product_id, variant_id, config jsonb, price_lines jsonb, total, menu_version_id)
```

Configurations are stored as canonical JSON on the order item **together with the priced lines and
the menu version**, so past orders reprint and reprice exactly.

## 6. Worked examples

**Classic burger** — `renderer: stack`; groups: bun (single, required, default sesame), protein
(quantity 1–3 of one protein, extra at `extra_price`), doneness (single, rule: only beef), cheese
(multi max 3), veg (multi, defaults lettuce+tomato removable), sauces (multi, free_qty 2), extras,
meal (combo slot). Price: 3.500 + cheddar 0.300 = **3.800 JOD** (golden test already passing).

**Iced oat latte, large** — `renderer: fill`; axes size (S/M/L) × temperature (hot/iced) → variant
`L+iced` (glass 400 ml, price 2.750, recipe 3 shots). Groups: milk (single, default full fat, oat
`price_by_variant` +0.350 in L), shots (quantity 1–4, included = recipe shots, extra +0.400), syrups
(quantity, pumps, 15 ml each, +0.250 per syrup type), sweetness (slider 0–3, free), ice (single,
required when iced), foam (hidden when iced). Ticket: "L ICED LATTE · OAT · 3 SH · 1 VAN · LIGHT ICE".

**Americano** — fill: shots + hot water; rule hides milk group; optional "splash of milk" option.

**Cappuccino / flat white** — same base recipe (espresso + steamed milk) with different `foam`
defaults (cappuccino: extra foam; flat white: microfoam, smaller cup) — **data, not code**.

**Matcha** — base liquid matcha + milk choice; sweetness; iced/hot variants.

**Smoothie / mojito** — fill with fruit purées (`kind: base`), ice, mint/lime toppings; size
variants; "no sugar" option.

**Fries with dips** — `renderer: card`; groups: size (variant), seasoning (single), dips
(quantity, free_qty 1).

**Burger meal** — combo with slots main (any burger config) + side (fries default, onion rings +0.250)
+ drink (soft drink or a built drink; base included, extras charged).

## 7. Migration from the current demo engine

| Current (`src/engine`) | Becomes |
|---|---|
| `builders[].steps` with `categories`, `min`, `max`, `count`, `doneness` | modifier groups (`selection`, `min/max`, `quantity`, rules) |
| `stack.ts` auto order, geometry, protein count | `stack` renderer + slot ordering |
| `fill.ts` presets, syrups sink / shots float | `fill` renderer + variants + fill kinds |
| `pricing.ts` | generic `price()` with variants, free quantities, combos |
| `upsell.ts`, `titles.ts`, `expr.ts` | rules engine (same safe language) |
| `training/score.ts`, `rush.ts` | unchanged; recipes come from `recipe_lines` |
| seed JSON | menu version snapshot format |

Keep the golden tests and add: variant pricing, free quantities, rule visibility, combo pricing,
canonical keys, ticket text in ar/en, and property-based tests (random configs always validate or
explain why not; price never negative; server price = client price).

## 8. Admin experience for configuring

- Start from **templates**: "Burger (stacked)", "Espresso drink", "Iced drink", "Smoothie",
  "Simple item". Each pre-creates sensible groups and rules.
- Edit groups as reusable blocks ("Milk choice" used by 12 drinks: change oat price once).
- Live preview on the real renderer while editing; a "test order" panel shows price, ticket text and
  recipe for any configuration.
- Rule editor with plain-language presets (hide/require/disable when…) generating the expression;
  advanced users see the expression with validation (`validateExpr` already exists).

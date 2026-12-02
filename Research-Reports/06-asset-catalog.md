# Report 06 — Asset Catalog

Scope: every asset provided with this project (`assets/`, `design/`, `animations/`), the media found
inside the 13 audited repositories, and external sources. **No original file was modified, moved or
overwritten.** Full per-file data: [`assets/asset-inventory.csv`](assets/asset-inventory.csv).
Labelled preview of the image pack: [`assets/asset-contact-sheet.png`](assets/asset-contact-sheet.png).

## 1. Provided assets — overview

| Group | Files | Type | Purpose | Licence | Production? |
|---|---|---|---|---|---|
| `assets/packs/flat-warm/` | 99 SVG + `manifest.json` | Vector illustrations | Burger layers (56) and drink items (43) for the builders | "Original work, owned by the project" (manifest) | **Test pack by design** — fine for demos/wireframes; to be replaced by a real pack |
| `assets/previews/` | 2 PNG (1680×2800 contact sheet, 1920×627 stacks) | Raster previews | Visual QA of the pack | Project | Internal only |
| `assets/README.md` | 1 | Doc | Manifest contract, pack rules, AI prompt pack | Project | — |
| `design/` | 11 `.dc.html` artboards + `canvas.json` + README | HTML mockups | Approved screens: Main, Builder, Drink, Cart, Done, TrainHome, TrainLearn, TrainRush, TrainResult (390×844), Kitchen (1194×834), Admin (1280×900) | Project | Reference designs. They reference 31 canvas images (`/_blob/…`) that are **not included**; the app uses the asset pack instead |
| `animations/` | `animations.css` (10.7 KB), `animations.js` (15.3 KB), `gallery.html` (231 KB), template | CSS/JS motion library | **35 animations**: burger 12, money/ordering 5, game 4, drinks 7, training 7 | Project | ✅ Production-grade approach (transform/opacity, reduced-motion) |
| `tools/` | `gen_assets.py`, `preview.py`, `build_gallery.py` | Scripts | Regenerate pack, render previews, build gallery | Project | Internal |

### 1.1 Asset pack quality check (automated + visual)

- **99 SVG files, 149 KB total** (184 B – 9.1 KB each). All 99 are referenced by the manifest; the
  manifest references no missing file. **No duplicates** (SHA-1). No embedded raster images, no text
  nodes, no filters — clean, light vectors.
- **Geometry is consistent:** every burger layer is 400 units wide; `base` and `stack_height` are
  within each layer's height; SVG height matches the manifest height at width 400 for every layer.
- **Visual consistency:** one flat, warm illustration style, same lighting (top-left), same width.
- **Weaknesses found in the preview:** white or near-white items (`sauce_garlic`, `sauce_mayo`,
  `sauce_ranch`, `ice`, `steam`, `bubbles`, `milk_foam`) are almost invisible on light backgrounds —
  give them a subtle outline or always show them on a tinted stage. Liquids are flat colour circles
  (fine as picker icons; the glass renders liquids as colour bands from the manifest).

### 1.2 Burger layers (56)

| Category | Count | Keys |
|---|---|---|
| Bun top / bottom | 5 + 5 | sesame, brioche, black, potato, wholewheat |
| Protein | 8 | patty_beef, patty_chicken_crispy, patty_veggie, patty_kofta, patty_lamb, patty_fish, chicken_shawarma, turkey_slices |
| Cheese | 6 | cheddar, swiss, mozzarella, halloumi, american, pepper_jack |
| Veg | 11 | lettuce, tomato, onion, pickles, jalapeno, mushroom, onion_caramelized, onion_crispy, rocca, coleslaw, beetroot |
| Sauce | 13 | ketchup, mayo, garlic, bbq, spicy, mustard, house, honey_mustard, tahini, sriracha, ranch, truffle, buffalo |
| Extra | 6 | avocado, beef_bacon, egg, onion_rings_fried, pineapple, hash_brown |
| Stage | 2 | board (400×40), wrap_paper (400×260) |

Typical sizes: buns 400×150 (top) / 400×72 (bottom), patties 400×66, cheese 400×56, sauces 400×30.
Halal check: no pork (bacon is **beef** bacon). ✅

### 1.3 Drink items (43)

| Category | Count | Keys |
|---|---|---|
| Vessels (back/front pairs) | 6 | glass_tall (400 ml), paper_cup (350 ml, opaque), mug (300 ml, opaque) — 300×420 with interior polygons |
| Liquids | 21 | espresso, milk, milk_foam, water, syrups (caramel, vanilla, hazelnut, blue), chocolate_sauce, strawberry_puree, passion_fruit, lemon_mint, orange_juice, hot_chocolate, matcha, mango, cola, sparkling_water, karak_tea, black_tea, cold_brew |
| Solid / effects | 3 | ice (overlay), steam, bubbles |
| Toppings | 13 | whipped_cream, caramel_drizzle, mint_leaves, lemon_slice, cinnamon, marshmallows, choc_chips, cocoa_powder, sprinkles, orange_slice, strawberry, latte_art_heart, foam_cap |

## 2. Gaps (what is missing for Burger & Barista)

**Priority 1 — Burger**

| Missing | Why it matters |
|---|---|
| Photographic or high-fidelity layer pack (same camera, transparent PNG/WebP @2×) | The flat pack looks like a game; owners will want their real food. `assets/README.md` already contains the shoot rules and an AI prompt pack. |
| Exploded-view hero art and a "finished burger" beauty shot per preset | Menu cards and share images |
| Fries (regular, curly, loaded), chicken sides (wings, tenders, nuggets), dips | Combos and meals |
| Desserts, cookies | Basket size |
| Burger wrapping/packaging photo, branded paper | Takeaway confirmation |

**Priority 2 — Coffee**

| Missing | Why it matters |
|---|---|
| Cup sizes (S/M/L) for each vessel | Size selection must be visual |
| Milk alternatives (oat, almond, soy, lactose-free) as liquids | Common upsell |
| Drink-specific references: americano (espresso + water), cappuccino/flat white foam profiles, mocha, iced latte glass | Engine can compose them from existing liquids, but icons and hero shots are needed |
| Espresso machine, extraction, milk pouring, latte art photos/video | Barista storytelling on the storefront and training |
| Coffee beans/origin imagery, matcha whisking | Specialty positioning |
| Smoothies, fresh juices, mojito glass and garnishes | Additional products |

## 3. Media inside the audited repositories

| Repository | Media found | Quality / content | Licence status | Use? |
|---|---|---|---|---|
| AtlasQR | 8 PNG (4 product photos 1448×1086 / 1774×887, ~2 MB each: cardamom cold brew, citrus tonic, butter croissant, café cover; 4 design screenshots) | **High-quality, premium café aesthetic** (sunlit stone table, plants) — fits the specialty-coffee direction. Repo docs call them "generated local seed images". | MIT (repo) | ✅ **Candidate placeholders for the barista storefront**, after confirming generation provenance. Convert to WebP (~150 KB). |
| Crust & Crave | 2 JPG screenshots, 1 noise texture PNG, favicon; food art is inline SVG code | Screenshots not useful; SVG art is code | MIT | SVG pizza/crepe art reusable with notice; burger art too simple |
| Smart Menu | 38 WebP + 19 PNG (culinary category images 1024×745, OG images 1200×630, icons), 12 WOFF2 fonts | Good food photography/AI imagery, Arabic brand | **Proprietary** | ❌ |
| Satisfecho | 396 files (164 MB): static sites of real restaurants under `front/sites/` (kebab, pizza venues, an 8.5 MB hero video), small product JPEGs of unknown origin in `back/uploads/`, manual screenshots; 138 exact-duplicate copies | Mixed; includes third-party restaurant branding | AGPL code; images are third-party | ❌ |
| QRMenu | 56 files: 22 screenshots (tablet 2560×1600), mobile assets, marketing images | Product screenshots | No licence | ❌ |
| Elitale | 24 PNG screenshots (3024×1656) | Screenshots | AGPL | ❌ |
| Pizzalio | 16 images: people eating pizza, top-down pizza (1536×1024 PNG + WebP sizes) | AI-style lifestyle photos; pork toppings | No licence | ❌ |
| Crispy | none (images not committed) | — | No licence | ❌ |
| Others | favicons / framework SVGs only | — | — | — |

No Lottie, Rive, 3D model (glTF/GLB/FBX) or video files suitable for our product were found in any
repository. (Satisfecho's only videos are a tenant site's hero clips.)

## 4. External sources — suitability

Licence details are in Report 03. Practical recommendation per need:

| Need | Best source | How to search | Notes |
|---|---|---|---|
| Marketing hero photos (burgers, coffee, baristas) | Pexels, Unsplash | "smash burger dark background", "latte art top view", "barista pouring milk", "iced coffee glass" | Commercial OK, no attribution; no implied endorsement; never in logos |
| Menu photos for a specific restaurant | **The restaurant's own photos** (shoot guide in `assets/README.md`) | — | Most convincing; tenant confirms rights on upload |
| Layered burger ingredients | AI generation with one fixed prompt, or a studio shoot | Prompt pack in `assets/README.md` | Stock sites rarely have consistent side-view layers |
| UI micro-animations (success tick, loader, empty states) | LottieFiles free | "food delivery", "coffee cup", "checkmark" | Lottie Simple License; record URL/creator |
| Interactive vector animations | Rive community | "coffee", "burger" | CC BY 4.0 — credits page required |
| 3D hero for marketing | Spline (paid plan to remove logo), Sketchfab **Standard/CC0** models | "burger", "coffee cup" | Keep off ordering screens; reject CC BY-NC/ND |
| Components | shadcn/ui, Magic UI, Aceternity UI (free), 21st.dev (check each) | — | See Report 05 §10 |

## 5. Recommendations

1. **Keep `flat-warm` as the test/demo pack** (it is consistent and tiny); fix the low-contrast white
   items with a 1 px warm outline.
2. **Commission the real burger pack** first (AI fixed-prompt pipeline or a one-day studio shoot),
   following the manifest contract — no code changes needed to swap packs.
3. **Barista pack:** extend the drink manifest with cup sizes, milk alternatives and drink presets;
   use AtlasQR's MIT café photos as temporary storefront imagery after provenance check.
4. **Create an asset register** (Report 03 §6) before adding any external file.
5. Do not use any media from QRMenu, Thaliq, Smart Menu, Satisfecho, Elitale, Pizzalio or Crispy.

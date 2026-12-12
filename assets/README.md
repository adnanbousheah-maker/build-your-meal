# Asset packs (image bank)

The app never hard-codes an image. Every ingredient points to an **asset key**
(`patty_beef`, `cheese_cheddar`, `espresso`…), and each **pack** maps those keys to
files in its `manifest.json`. Switching the look of the whole app means switching
the pack. A restaurant can also override single keys with its own photos.

```
assets/packs/
  photo/                ← the demo's pack: real-looking photos (AI-generated), "style": "photo"
    manifest.json
    burger/*.webp       ← 800 px wide; burger/sm/*.webp are the 400 px copies
    presets/*.webp      ← the seed presets pre-composed (tools/compose_photo_presets.py)
  studio/               ← hand-drawn SVG pack; the 3D models are made to match it
  flat-warm/            ← first placeholder pack (original SVG, ours to use)
  <next-pack>/          ← any other pack: same keys, same manifest shape
```

The photo pack is built from the raw photos in `tools/photo_src/` by
`python3 tools/process_photo_pack.py tools/photo_src` (cut-out, levelling,
geometry, small copies), then `python3 tools/compose_photo_presets.py`.

## Manifest contract (what every pack must provide)

Burger layers (side view, all layers share `canvas_width` = 400):

| field | meaning |
|---|---|
| `file` | path inside the pack (SVG, PNG or WebP with transparency); a raster file is 2× (800 px wide) |
| `file_sm` | optional: the same picture at 1× (400 px wide), used for small pictures via `srcset` |
| `height` | height of the layer's own canvas, in px at width 400 |
| `base` | y inside the layer where it **rests** on the layer below |
| `stack_height` | how far it raises the next layer (its visible thickness) |
| `category` | bun_top, bun_bottom, protein, cheese, veg, sauce, extra, stage |
| `name.ar` / `name.en` | display names |

Pack-level `style`: `"photo"` for real photos. The app then draws the burger
from the photos everywhere (no 3D models, which would look drawn next to
them). Leave it out (or `"art"`) for drawn packs.

Placement rule used by the engine: a layer is drawn so that its `base` line sits on
the current stack level; the level then rises by `stack_height`. Drips, lettuce
frills and cheese hang below `base` and overlap the layer underneath, which is
what makes the stack look pressed together.

Drink pack:

| field | meaning |
|---|---|
| `glass_back` / `glass_front` | vessel art; `interior` is the polygon liquids are clipped to, `capacity_ml` sets the scale |
| liquids (`category: "liquid"`) | `color` is used to fill a band whose height = ml / capacity; the file is only the picker icon |
| `ice` (`overlay: true`) | drawn over the liquids, inside the glass |
| toppings (`anchor: "rim"`) | drawn above the rim |

## Rules for a new pack (so layers stack correctly)

1. **Same camera for everything**: straight side view, eye level, no perspective.
2. **Same width**: the widest part of each layer spans the same width (≈ 90% of the canvas).
3. **Same light**: soft key light from top-left, no cast shadows on the background.
4. **Transparent background**, cropped tight top and bottom, WebP or PNG at 2× (800 px wide).
5. **Measure `base` and `stack_height`** for every layer, then run `tools/preview.py` to check the stacks.
6. Picker thumbnails are generated from the same files; no separate icon set is needed.

## Where the real image bank can come from

| Option | Good for | Watch out for |
|---|---|---|
| **AI-generated, one fixed prompt** (recommended next step) | Full consistency, local items (halloumi, garlic sauce, lemon mint), cheap to redo | Must be checked layer by layer; use the prompt pack below |
| **Game asset kits** (itch.io *Burger maker game kit*, GameDev Market *Burger maker scene kit*, Construct *Burger maker game kit*, Unity Asset Store burger packs) | Ready, layered, consistent cartoon style, a few dollars | Cartoon look; check each licence allows commercial use in an app |
| **Stock** (Adobe Stock, Freepik/Magnific, Vecteezy) | Realistic photos | Hard to get every ingredient from one shoot at one angle |
| **Photo shoot of the restaurant's own ingredients** | Most convincing for a real client, and for staff training it shows the real product | Needs a simple setup: white sweep, fixed camera height, one light |

## AI prompt pack (for the real pack)

Use one base prompt and change only `{INGREDIENT}`. Generate at 2048 px, then cut out
and resize to 800 px wide.

```
Studio product photo of {INGREDIENT} for a burger, isolated single layer, perfectly
straight side view at eye level, no perspective, centred, spanning 90% of the frame
width, soft diffused key light from top-left, subtle realistic texture, appetising,
clean edges, plain pure white background, no plate, no shadow on background,
no text, high detail, commercial food photography
```

`{INGREDIENT}` list: top half of a sesame seed burger bun (cut side down) · bottom
half of a sesame bun (cut side up) · brioche top · brioche bottom · black charcoal
bun top with white sesame · black bun bottom · thick grilled beef patty · crispy
fried chicken fillet · veggie patty · one slice of melted cheddar draping over the
edges · melted Swiss slice · melted mozzarella · three slabs of grilled halloumi with
grill marks · frilly green lettuce leaf lying flat · two thick tomato slices · thin
red onion rings lying flat · four pickle slices in a row · jalapeño slices in a row ·
sliced sautéed mushrooms · crispy bacon strips · fried egg with whole yolk · three
golden fried onion rings · avocado slices fanned in a row · a drizzle of ketchup /
mayonnaise / garlic sauce / BBQ / spicy sauce / mustard / burger sauce, seen from the
side, dripping slightly.

Drinks: tall clear glass, empty, straight front view · clear ice cubes · whipped
cream swirl · caramel drizzle · fresh mint sprig · lemon wheel on a rim.

The repo has `social-media-skills:nano-banana` / `flux` prompt skills and image
models available through the user's connectors, if we want Claude to produce the
pack in a later session.

## Tools

- `tools/gen_assets.py <out_dir>` — regenerates the placeholder pack.
- `tools/preview.py <pack_dir> <out_dir>` — renders stacked burgers, filled drinks and a contact sheet to check a pack.

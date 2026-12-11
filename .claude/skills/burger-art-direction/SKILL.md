---
name: burger-art-direction
description: Use when adding or changing a 3D burger ingredient, its colours, or how layers animate in src/components/burger3d. Keeps every ingredient in one appetising, consistent style.
---

# Burger art direction

The burger is the product. Every ingredient must look edible at thumbnail size
(about 90 px) and in the live stage (about 220 px wide).

## Look
- Real proportions in centimetres: bun Ø ≈ 11.3, patty Ø ≈ 10.9 and 1.3 thick,
  cheese slice ≈ 9.8 square, drooping past the patty edge.
- Warm, saturated food colours; never grey. Light comes from the top-left.
- Organic edges: use `fbm`/`noise3` from `noise.ts` for outlines and surfaces.
  Nothing perfectly round or flat, but no noisy "rock" look either.
- Gloss only where food is wet: sauces, egg yolk, tomato, melted cheese
  (MeshPhysicalMaterial + clearcoat). Bread and meat stay mostly matte.
- Colour comes from vertex colours (`paint`) or small canvas textures
  (`textures.ts`). No image files, no downloaded models.
- Deterministic: seed every random choice from the asset key (`hashString`),
  so thumbnails and the live burger match.

## Motion
- `drop`: falls under gravity, small bounce, squashes the layers below.
- `lid` (top buns): comes down tilted, closes, then a puff of steam.
- `squeeze` (sauces): spreads out from the centre with drips.
- A layer that slots under existing ones enters from the side while the
  layers above lift and settle.
- Removal flies out sideways with a spin. Nothing just vanishes.
- Everything must still look right with motion off (`useMotionOk()` false).

## Checklist for a new ingredient
1. Add a builder to `BUILDERS` in `ingredients.ts` under the pack's asset key.
2. Set `thickness` so the next layer sits on it without a gap or overlap.
3. Check it alone (an option thumbnail) and inside a full burger.
4. Check it in the builder on a 390 px wide screen (see visual-check).

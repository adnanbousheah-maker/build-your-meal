# Build plan

Each phase ends with something that can be demoed. Do them in order.

## Phase 0 — Skeleton (½ day)
- Next.js + TS strict + Tailwind + next-intl (ar default RTL, en) + Zustand + zod + Vitest + Playwright.
- Copy `assets/packs/*` → `public/packs/`, `animations/animations.css` → global CSS, port `animations.js` into `src/lib/motion/` as typed modules (`Stack`, `Glass`, `fx`).
- Supabase project linked; `supabase/migrations/0001_init.sql` applied; `pnpm seed` loads `data/seed/demo-restaurant.json`.
- **Accept:** `/ar` and `/en` render, direction flips, CI runs typecheck + lint + tests.

## Phase 1 — Engine (1–2 days) `src/engine`
- `types.ts` from the seed JSON shape (zod schemas, inferred types).
- `stack.ts`: add/remove/reorder; `autoOrder()` from `builders.burger.auto_stack_order`; geometry from manifest.
- `fill.ts`: liquids by ml with capacity clamp, ice levels, toppings.
- `pricing.ts`: base + per-ingredient + extra protein count + combos; returns lines and subtotal in minor units.
- `upsell.ts`, `titles.ts`: tiny safe expression evaluator (no `eval`), whitelisted functions `count`, `has`, comparisons, `&&`, `||`.
- `training/score.ts`: compare attempt vs recipe → score 0–100 using `training.scoring`; list mistakes with step index and kind.
- `training/rush.ts`: generate N orders with random `rush_modifiers`, deterministic with a seed.
- **Accept:** ≥ 90% coverage; golden tests: Classic preset = 3.500 + 0.300 = 3.800 JOD; triple beef adds 2 × 1.500; a Classic built with sauce above lettuce loses exactly the `wrong_order` points.

## Phase 2 — Customer builder (3–4 days)
- Restaurant page `/r/[slug]`: hero, "most ordered" presets, start buttons for burger and drink. ISR + `revalidateTag('menu:<id>')`.
- Builder route: Stage on top (burger `Stack` or drink `Glass`), step tabs, option grid with ingredient thumbnails (rendered from the same layer files), sticky bottom bar with live price (`fx.countTo`) and Next.
- Animations from the gallery: drop/squash, melt, sauce draw, leaf wiggle, slam + crumbs, remove fly-out, price chip, height meter, fun title pop, idle breathing; drinks: pour, ice, bubbles, steam, whipped cream.
- Long-press a layer to remove it; drag to reorder (customer mode only).
- "Surprise me" slot machine; presets load instantly (no animation) then wiggle.
- Upsell toasts at the three triggers in the seed.
- **Accept:** builds a Classic in ≤ 8 taps; 60 fps on a mid Android (Chrome DevTools 4× CPU throttle shows no long tasks > 50 ms during animations); works offline after first load.

## Phase 3 — Cart, order, kitchen (2–3 days)
- Cart with combos, editing an item reopens the builder with its state.
- `POST /api/orders` exactly as ARCHITECTURE §4.3 (zod, rate limit, server re-price, `place_order`, broadcast). Idempotency key generated per cart.
- Order confirmation: number, confetti, wrap animation, share card (`/api/og/burger` renders the stack as an image with the burger's name).
- Kitchen screen `/kitchen/[branch]`: columns new → preparing → ready, sound + highlight on new order, big type, tap to advance; reconnect logic (fetch open orders then subscribe).
- **Accept:** two browsers: order on phone appears on kitchen screen in < 1 s; double-tapping "Order" creates one order; killing Wi-Fi on the kitchen screen and restoring it shows missed orders.

## Phase 4 — Staff training (3–4 days)
- Staff sign-in (email or phone OTP), membership required.
- `/train`: assigned recipes, progress rings, badges, streak.
- Levels from the seed: **Learn** (recipe visible beside the stage, ghost guide for the next layer), **Practice** (hidden, 2 hints), **Rush hour** (5 orders, 45 s each, modifiers like "no onion").
- Immediate feedback: correct → green pulse; wrong → shake + tip from the recipe; finish → stars, score, mistakes list, "try again".
- Drinks training: pour by holding a button; ml gauge with the target band and tolerance from the recipe.
- Attempts saved to IndexedDB and flushed in batches to `POST /api/training/attempts` (client-generated UUIDs).
- **Accept:** a full Rush run works in airplane mode and syncs later without duplicates; manager sees it within 5 minutes.

## Phase 5 — Admin (3–4 days)
- Menu editor over `menu_drafts.data`: ingredients, prices, steps, presets, upsell texts (ar + en side by side), live preview, **Publish** → new `menu_versions` row + revalidate.
- Recipe editor: build the recipe on the real stage, then mark quantities and tips per step.
- Photo override: upload a photo for any asset key; crop to width; set `base`/`stack_height` by dragging two lines on the image; preview the stack.
- Staff: invite, roles, assign recipes; progress table (from `my_restaurant_progress`).
- Reports: orders per day, average ticket, top ingredients, upsell acceptance; training pass rates.
- **Accept:** change a price → publish → customer page shows it within 10 s; uploading a photo for `patty_beef` changes only that restaurant.

## Phase 6 — Hardening for thousands of users (2 days)
- Rate limits (Upstash Ratelimit or Vercel WAF), request size limits, profanity filter.
- Sentry, Vercel Analytics, Supabase alerts at 70% of Realtime and DB quotas.
- `tests/load/k6-orders.js`: 5,000 VUs browsing, 300 orders/min for 10 min, 50 kitchen sockets. Pass: p95 < 800 ms, errors < 0.5%, zero duplicate orders.
- RLS test suite: anon cannot read orders; staff of restaurant A cannot read B; staff cannot read others' attempts.
- **Accept:** load test report committed to `docs/LOAD_TEST.md`.

## Later
- Pizza builder (`radial` kind, half-and-half) reusing the engine.
- Real image pack (see `assets/README.md`), sound pack, payments (`PaymentProvider`), printers, delivery.

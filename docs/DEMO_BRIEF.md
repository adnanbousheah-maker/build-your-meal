# DEMO BRIEF — the "wow" demo for a restaurant owner

**This file overrides BUILD_PLAN.md.** We are NOT building the production system
now. We are building a polished, self-contained demo to pitch the idea to one
restaurant owner. It must feel like a finished product, run from one link on his
phone, and let us edit everything without code.

Keep from the kit: the engine design (ARCHITECTURE §6), the asset pack and its
manifest contract, the animation library (`animations/`), the seed JSON, the
screen designs (`design/`), Arabic-first RTL with an EN switch.

Drop for now: Supabase, auth, RLS, rate limits, load tests, payments.

## Stack
Next.js (App Router, TypeScript) + Tailwind (logical properties) + Zustand with
`persist` (localStorage) + next-intl or a tiny i18n helper (ar default, en).
No backend. Deploys to Vercel as a static/edge app. Must run with `pnpm dev`.

## Data
- All data lives in one Zustand store persisted to localStorage, initialised
  from `data/seed/demo-restaurant.json`.
- "Reset demo" button restores the seed. "Export / Import JSON" in settings so
  a configured demo can be saved and moved to another device.
- Live sync between tabs on the same device with `BroadcastChannel`
  (customer tab places an order → kitchen tab shows it instantly). This is how
  we demo "order on the phone, appears in the kitchen" on one laptop.
- Generate ~2 weeks of realistic fake history (orders, training attempts) on
  first run so the dashboard looks alive; new real demo orders add on top.
  Mark it clearly "بيانات تجريبية" in the dashboard.

## Screens (match `design/*.dc.html`)
1. **Pitch landing `/`** — for the owner: one strong headline, the 3 ideas
   (ordering as a game · staff training · dashboard), big buttons into each
   mode, and a "جرّب كزبون" QR-style card. Uses the restaurant name/logo from settings.
2. **Customer** — home, burger builder, drink builder, cart with combo upsell,
   order done + share card. Every animation from the gallery that fits.
   Presets, "فاجئني" slot machine, fun titles, height meter, fast mode.
3. **Kitchen** `/kitchen` — tablet board (new / preparing / ready), sound +
   highlight on new order, tap to advance.
4. **Training** `/train` — pick a staff profile (no login), recipes with
   progress, Learn (recipe visible + ghost guide + tips), Practice (hidden,
   2 hints), Rush hour (timer, 5 orders, modifiers), result with stars,
   mistakes and badges. Burgers AND drinks (hold-to-pour with ml gauge).
5. **Dashboard** `/admin` — KPIs, orders by hour, top add-ons, upsell
   acceptance, staff readiness table, recent orders. Charts in plain SVG/HTML.
6. **Editors** (inside `/admin`, all bilingual fields side by side):
   - **Brand:** restaurant name, logo upload (stored as data URL), primary colour,
     currency. The whole app re-themes live. This is the wow moment: rename
     it to his restaurant in front of him.
   - **Ingredients:** add / edit / hide, price, category, pick the image from
     the pack OR upload a photo (data URL) and drag two lines to set `base`
     and `stack_height` with a live stack preview.
   - **Builders & steps:** order of steps, min/max per step, base price.
   - **Presets** ("most ordered"): build them on the real stage.
   - **Training recipes:** build the recipe on the real stage layer by layer,
     then set quantity and an optional tip per layer; drinks by ml with tolerance.
   - **Upsells & fun titles:** text (ar/en), trigger, price.
   - **Staff profiles:** name, role, assigned recipes.

## Must-haves for the wow factor
- Feels native on a phone: 390 px first, safe areas, no zoom on inputs,
  44 px targets, installable PWA with the restaurant's icon and name.
- 60 fps animations (transform/opacity only), `prefers-reduced-motion` respected.
- Arabic typography done right (IBM Plex Sans Arabic), Arabic numerals in ar,
  everything mirrored in RTL, EN switch everywhere.
- A **"Presenter tour"** button on the landing: a 6-step guided overlay that
  walks the owner through build → order → kitchen → training → dashboard → edit brand.
- No dead buttons. Anything not built shows a tasteful "قريباً" sheet.

## Phases (stop after each and show me how to try it)
1. Skeleton, i18n/RTL, store + seed, theme from brand settings, landing page.
2. Engine (stack, fill, pricing, upsell, titles, scoring) with unit tests.
3. Customer flow end to end with animations.
4. Kitchen screen + BroadcastChannel sync.
5. Training: learn, practice, rush, results, badges.
6. Dashboard with generated history + live demo orders.
7. Editors (brand, ingredients incl. photo upload, steps, presets, recipes, upsells, staff).
8. Presenter tour, PWA, polish pass on a real phone, deploy to Vercel.

## Done means
Works from one Vercel link on iPhone Safari and Android Chrome, in ar and en;
I can rename it to another restaurant, change a price, add a recipe and see all
of it reflected in the customer, training and dashboard screens without code.

# CLAUDE.md — ابنِ وجبتك (Build Your Meal)

A phone-first demo where a customer **builds a burger layer by layer** and
watches it come together in real-time 3D. Staff train on the same builder.
It is a static Next.js export with no backend: every bit of data lives in the
browser (IndexedDB), so the demo works from one link, offline, with no login.

**Current focus:** the building experience itself (3D burger, animation,
teaching the customer how to build) and overall polish. The kitchen screen
and order sync stay as they are for now; don't spend effort there unless asked.

## Commands
```bash
pnpm install
pnpm dev          # syncs asset packs, then next dev
pnpm typecheck    # sync packs + next typegen + tsc --noEmit
pnpm lint         # eslint (react-hooks rules are strict: no setState in effects, no ref writes in render)
pnpm test         # vitest (tests/unit, ~130 tests, engine is pure TS)
pnpm build        # static export to out/
```
Run lint, typecheck, test and build before every push. CI runs the same.

## Stack (what is really here)
- Next.js 16 App Router, `output: "export"` (static, no server, no API routes).
  Read `node_modules/next/dist/docs/` before using a Next API you're unsure of.
- React 19, TypeScript strict, Tailwind 4 (logical properties: `ms-`, `ps-`, `start-`).
- Zustand stores in `src/store/` (demo data, cart, orders, training), persisted with idb-keyval.
- zod for every external input (imports, sync messages, pack manifests).
- **three.js** for the burger (no react-three-fiber, no downloaded models).
- i18n: our own tiny `src/i18n` + `messages/ar.json` and `messages/en.json`.
  Arabic (Levantine, RTL) is the default; every UI string needs both files.
- Sounds are synthesized (`src/lib/sound.ts`), no audio files.

Not used (old docs may mention them): next-intl, Framer Motion, Playwright,
Sentry, Supabase, `app/[locale]`, drinks. `supabase/` and `tests/load/` are
leftovers from an earlier plan.

## Map
```
src/app/                    routes: / (landing), /order, /order/build, /order/cart,
                            /order/done, /train, /kitchen, /admin, /lab
src/engine/                 PURE logic, fully unit-tested: stack.ts (layers, ordering,
                            limits), pricing, upsell, titles, pack.ts (manifest contract),
                            expr.ts (safe expression language, no eval)
src/components/burger3d/    the 3D burger (see below)
src/components/builder/Stage.tsx   live burger: 3D when possible, 2D pack art otherwise
src/components/pack/BurgerStack.tsx burger pictures: live 3D hero or cached 3D render
src/components/order/       customer flow; Builder.tsx is the main screen,
                            Coach.tsx teaches the customer (intro + tips)
src/components/train/       staff training (learn, practice, rush)
assets/packs/<id>/          2D art packs + manifest (fallback and admin photo overrides)
data/seed/demo-restaurant.json     the demo menu, builder steps, upsells, recipes
animations/animations.css   CSS motion library (byo-* classes)
```

## The 3D burger (`src/components/burger3d/`)
- `ingredients.ts`: every ingredient is **modelled in code** (lathe/polar-grid
  geometry, noise, vertex colours, canvas textures). Units are centimetres,
  y up, each layer sits on y=0 and declares its `thickness` and `entry`
  (`drop`, `lid`, `squeeze`, `stage`). To add an ingredient: add a builder to
  `BUILDERS` under the same asset key as the pack manifest. Unknown keys fall
  back to 2D automatically.
- `Burger3D.tsx`: the live scene. A small spring loop: drop + bounce, squash
  of layers below, lid close + steam, sauce squeeze, fly-out on removal,
  side-entry when a layer goes under existing ones, camera pull-back as the
  stack grows, drag to spin, long-press to remove. The loop sleeps when idle.
- `snapshot.ts`: ONE shared off-screen renderer that renders thumbnails to
  cached data URLs, so a page uses at most one WebGL context for all of them.
- `studio.ts`: renderer settings (Neutral tone mapping, sRGB), lights from the
  top-left (matches the 2D packs), soft ground shadow, `canUse3D()`.
- Falls back to 2D when: no WebGL, `?flat=1` or `localStorage byo:flat=1`, a
  key has no 3D model, or the restaurant uploaded its own photo for a key.
- `?debug3d` in the URL shows whether 3D is on and why.
- Respect `useMotionOk()` (reduced motion / fast mode): no animation, same result.

## Rules
- Customer picks go through `selectIngredient` (limits are enforced there).
  Engine code stays pure; UI never re-implements stack rules.
- Layer order is by category (`autoRank` in `stack.ts`), not by tap order.
- No new runtime dependency without a reason; prefer code over assets. Any
  third-party asset must have a licence that allows it, credited in `CREDITS.md`.
- Mobile first: check every screen at 390×844. Tap targets ≥ 44px.
- Text: short, warm, Levantine Arabic first, then English.
- Work on a branch and open a preview deploy (Vercel builds every branch).
  Never push to `main` or touch production without the owner's say-so.

## Teaching the customer (Coach)
`Coach.tsx`: a 3-card intro the first time the builder opens, then one tip at
a time (`tipBun`, `tipSpin`, `tipHold`, `tipNext`), each shown once and stored
in `localStorage` under `byo:coach:*`. The `?` button in the builder header
reopens the intro. Keep tips one line and only when they help right now.

## Skills
- `.claude/skills/burger-art-direction/` — how ingredients should look and move.
- `.claude/skills/visual-check/` — how to check a change on a phone-sized screen.

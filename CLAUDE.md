# CLAUDE.md — ابنِ وجبتك (Build Your Meal)

A phone-first demo where a customer **builds a burger layer by layer** and
watches it come together in real-time 3D. Staff train on the same builder.
It is a static Next.js export with no backend: every bit of data lives in the
browser (IndexedDB), so the demo works from one link, offline, with no login.

**Current focus:** the building experience itself (realistic photo burger,
animation, teaching the customer how to build) and overall polish. The kitchen screen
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
assets/packs/<id>/          image packs + manifest: photo (the default, real photos),
                            studio (drawn, matches the 3D models), flat-warm
tools/                      photo pack pipeline (process_photo_pack.py, compose_photo_presets.py,
                            raw photos in tools/photo_src/)
data/seed/demo-restaurant.json     the demo menu, builder steps, upsells, recipes
animations/animations.css   CSS motion library (byo-* classes)
```

## Photos first (the "photo" pack)
- The seed uses the `photo` pack: AI-generated realistic photos, one straight
  side view per ingredient (`tools/photo_src/`, licence in its manifest).
  Its manifest says `"style": "photo"`, so `useWant3D` is false everywhere:
  the stage, cards, menu and cart all draw the photo layers (`Stage2D`,
  `BurgerStack2D`, `IngredientArt`) and three.js is never fetched
  (`useBoot3D(enabled)`). Data that says `asset_pack: "studio"` gets 3D back,
  but the dashboard has no pack picker yet: today that means editing an
  exported file (see `docs/MASTER_PLAN.md`, item A1).
- To change a photo: replace `tools/photo_src/<key>.jpg` (flat white or grey
  background, same camera and light as the others), then run
  `python3 tools/process_photo_pack.py tools/photo_src` and
  `python3 tools/compose_photo_presets.py`, and check the stacks.
- Every photo layer has a 400 px copy (`file_sm`), picked through `srcSet` +
  `sizes` for small pictures. Seed presets are pre-composed into one image
  each (`photo-shots.json`, `composedShot()` in `src/lib/photoShots.ts`), so
  the menu loads 1 picture per burger, not ~10. Keep both in step after
  changing a photo or a seed preset (unit tests check it).
- Saves from before v4 that were on `studio` move to `photo` (`migrateDemo`).

## The 3D burger (`src/components/burger3d/`, drawn packs only)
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
- **First load stays light.** Pages paint the 2D pack art first. `boot.ts`
  starts 3D only after the page is interactive (first touch/key, or idle after
  load); `Stage` and `BurgerStack` then fade the 3D in over the 2D in the same
  box (no layout shift). Never import `three`, `ingredients.ts`, `studio.ts` or
  `snapshot.ts` statically from a page or shared component: go through
  `use3D.ts` / `keys.ts` / `support.ts` (three-free) and dynamic `import()`.
- Option-card thumbnails and the seed preset burgers are **pre-rendered** to
  `public/3d/` (`<key>.webp`, `preset-<key>.webp`; presets are listed by their
  layers in `preset-shots.json`). After changing a model in `ingredients.ts` or
  a seed preset, run `pnpm build && pnpm start`, then
  `CHROME=/path/to/chrome pnpm thumbs:3d`, and commit the images. `keys.ts`
  lists the 3D keys (unit tests keep it and `preset-shots.json` in step).
- `snapshot.ts`: ONE shared off-screen renderer for the other burger
  thumbnails (cart, edited presets), loaded after boot. One photo at a time:
  build + `compileAsync` in one idle frame, render in the next, encode with
  `toBlob` (never a blocking `toDataURL`). Cached.
- `studio.ts`: renderer settings (Neutral tone mapping, sRGB), lights from the
  top-left (matches the 2D packs), soft ground shadow. On phones
  (`isLowPower()` in `support.ts`) it skips the reflection bake (PMREM), uses
  512px shadows, 1.5× pixels and MeshStandard instead of MeshPhysical.
  `?hq3d` forces the full studio.
- `Burger3D` compiles shaders (`compileAsync`) before its first frame and
  calls `onReady`; nothing shows until then.
- Falls back to 2D when: no WebGL, `?flat=1` or `localStorage byo:flat=1`, a
  key has no 3D model, or the restaurant uploaded its own photo for a key.
  No test WebGL context is made up front (it costs as much as the real one);
  if the real context fails, `fail3D()` switches every 3D spot back to 2D.
- Anything that first appears after hydration must not out-size the static
  shell's first paint with an opacity fade-in, or Lighthouse counts it as the
  late LCP; the builder's coach intro opens once fonts and the stage settle.
- `?debug3d` in the URL shows whether 3D is on and why.
- Respect `useMotionOk()` (reduced motion / fast mode): no animation, same result.

## Rules
- **Money is integer minor units** (JOD = 3 decimals). Format only at the edge
  with `Intl.NumberFormat`; never do money maths on formatted strings or floats.
- **Halal context:** no pork anywhere in seeds, copy or models ("beef bacon",
  never "bacon").
- **Customer text** (names, burger names) is length-limited and
  profanity-filtered (ar + en): always pass it through `cleanCustomerText`
  (`src/engine/text.ts`).
- **No hard-coded UI text:** every string lives in `messages/ar.json` and
  `messages/en.json`. Use `ms-/me-/ps-/pe-/start/end`, never left/right.
- **Speed:** Lighthouse mobile performance ≥ 90 on the builder route is the
  goal (never merge below 85). Measure the median of 3 runs on a gzip server
  (`pnpm start`) with `?nosw`, on `/order/build/` and `/order/`.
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
a time (`tipSpin`, `tipHold`, `tipNext`), each shown once and stored
in `localStorage` under `byo:coach:*`. Tips show as a banner across the top
of the stage, never over the burger. When the burger can't spin (photo pack,
2D) the intro's second card teaches press-and-hold instead (`t2Flat`). On an empty board the stage hint says
what to do and the option cards pulse (`tipBun`, no bubble). `tipSpin` shows
only when the 3D burger is on (the 2D fallback can't spin). The `?` button in
the builder header reopens the intro. Keep tips one line and only when they
help right now.

## Skills
- `.claude/skills/burger-art-direction/` — how ingredients should look and move.
- `.claude/skills/visual-check/` — how to check a change on a phone-sized screen.

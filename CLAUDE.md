# CLAUDE.md — Build-Your-Meal

> **CURRENT PLAN: `docs/PLAN.md` (burger only, no payments).** It overrides DEMO_BRIEF where they
> differ. Customer selection must go through `selectIngredient` (enforced limits).
>
> **CURRENT GOAL: the demo.** Read `docs/DEMO_BRIEF.md` first. It overrides
> BUILD_PLAN.md and drops Supabase/auth for now (browser storage only). The
> rules below still apply except those about Supabase, RLS and Realtime.

You are building a web app where food is built like a game. One builder engine,
two modes: **customer ordering** and **staff training**. Read these first:

1. `docs/ARCHITECTURE.md` — system design, request paths, scaling rules (follow it).
2. `docs/BUILD_PLAN.md` — phases, tasks and acceptance criteria. Work phase by phase.
3. `data/seed/demo-restaurant.json` — the menu, builders, upsells, training recipes.
4. `assets/README.md` + `assets/packs/flat-warm/manifest.json` — the image contract.
5. `animations/` — the motion library (`animations.css`, `animations.js`) and
   `gallery.html`, a working reference for every animation. Port, don't reinvent.
6. `supabase/migrations/0001_init.sql` — tested schema with RLS and `place_order`.
7. `design/` — screen designs (if present) to match.

## Stack (do not swap without asking)
Next.js (App Router) + TypeScript (strict) · Tailwind with logical properties ·
next-intl (ar default, RTL; en) · Zustand · Motion (Framer Motion) where the CSS
library is not enough · zod · Supabase (Postgres, Auth, Realtime Broadcast,
Storage) · Vercel · Vitest + Playwright · k6 for load tests · Sentry.

## Repo layout
```
app/[locale]/...            routes (see ARCHITECTURE §7)
app/api/...                 route handlers
src/engine/                 PURE TypeScript: stack, fill, pricing, upsell, titles, training/score, rush, i18n
src/components/builder/     Stage (burger), Glass (drink), StepTabs, OptionGrid, BottomBar
src/components/train/       RecipeCard, Timer, ScoreSheet, Badge
src/lib/supabase/           server + browser clients
public/packs/<id>/          asset packs (copy assets/packs/* here at build)
public/animations/          animations.css (imported globally)
supabase/migrations/        SQL
tests/unit, tests/e2e, tests/load
```

## Non-negotiable rules
- **Arabic first.** `dir="rtl"` for ar. Never hard-code UI text: everything in
  `messages/ar.json` + `messages/en.json`. Use `ms-/me-/ps-/pe-/start/end`, never
  `ml-/mr-/left/right` for layout. Arrows and step order flip in RTL.
- **Money is integer minor units** (JOD = 3 decimals). Format only at the edge with `Intl.NumberFormat`.
- **The engine is pure and shared.** No React, no fetch inside `src/engine`. The
  server re-prices every order with it; never trust a client total.
- **No server call while building.** Building is client state only.
- **Images are data.** Never import an ingredient image directly; resolve
  `asset key → pack manifest → (restaurant override?) → URL`. Layers are placed by
  the manifest's `base` and `stack_height` (see `assets/README.md`).
- **Animations: transform/opacity only**, respect `prefers-reduced-motion`, and
  offer a "fast mode" toggle that skips build animations.
- **Realtime only for kitchen and manager screens**, via Broadcast channels
  `kitchen:{branch_id}`. Customers and trainees never open a socket.
- **RLS stays on.** Service-role key only in server code. Add an RLS test for
  every new table.
- Customer text (names, burger names) is length-limited and profanity-filtered (ar + en).
- Halal context: no pork items anywhere in seeds or copy ("beef bacon", not "bacon").

## Commands (set these up in phase 0)
```
pnpm dev | pnpm build | pnpm lint | pnpm typecheck
pnpm test           # vitest (engine must stay ≥ 90% covered)
pnpm e2e            # playwright, runs in ar and en, mobile viewport 390x844
pnpm db:reset       # supabase db reset (migrations + seed)
pnpm seed           # load data/seed/*.json into menu_drafts + publish v1 + training_recipes
k6 run tests/load/k6-orders.js
```

## Definition of done for any task
Typecheck, lint, unit and e2e green; works in ar (RTL) and en; works at 390 px
wide; no layout shift when layers animate; Lighthouse mobile performance ≥ 90 on
the builder route.

## Placeholder notice
The `flat-warm` image pack is a **test pack**. Build everything so a new pack can
replace it by adding a folder and changing `restaurants.asset_pack`. Do not tune
code to the look of these placeholder images.

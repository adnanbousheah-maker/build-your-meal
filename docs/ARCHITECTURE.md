# Architecture — Build-Your-Meal (customer ordering + staff training)

## 1. What we are building

One product, one builder engine, two modes:

| | Customer mode (sales) | Staff mode (training) |
|---|---|---|
| Who | Restaurant customers, no account | Restaurant employees, signed in |
| Goal | Build a burger / drink like a game, then order | Build the restaurant's recipe **correctly** |
| Rules | Free choice, live price, upsell moments | Exact order and quantities, score, timer |
| Output | An order on the kitchen screen | An attempt + progress the manager can see |

Products in v1: **burger** (stacked layers) and **drink** (glass filled with liquid
bands, ice, toppings). Pizza is planned as a third builder kind (`radial`: base +
toppings scattered on a circle, with half-and-half) and must fit the same engine.

Languages: **Arabic first (RTL)**, English as a switch. Every string, ingredient
name and recipe tip exists in both.

## 2. Design goals that drive the architecture

1. **Thousands of people browsing and building at the same time must cost almost
   nothing.** Building happens 100% in the browser. No server call per tap.
2. **The only hot write is "place order"**, and it is one short transaction.
3. **Live sockets only where a screen must update by itself** (kitchen screen,
   manager live board). Customers and trainees never hold a socket.
4. **Everything is per-restaurant (multi-tenant)** and isolated in the database
   with Row Level Security, not only in app code.
5. **Looks are data.** Asset packs and menu JSON can change without a deploy.

## 3. System diagram

```mermaid
flowchart LR
  subgraph Clients
    C[Customer phone<br/>QR / bio link]
    T[Staff phone / tablet<br/>training]
    K[Kitchen screen]
    M[Manager dashboard]
  end

  subgraph Vercel
    CDN[(Edge CDN<br/>static pages, JS, asset packs)]
    API[Route handlers<br/>/api/orders /api/training/*]
    ADM[Admin pages<br/>server components]
  end

  subgraph Supabase
    PG[(Postgres + RLS)]
    AUTH[Auth]
    RT[Realtime<br/>broadcast channels]
    ST[(Storage<br/>restaurant uploads)]
  end

  C -->|GET menu snapshot + assets| CDN
  T -->|GET recipes + assets| CDN
  C -->|POST order| API
  T -->|POST attempt batch| API
  API -->|RPC place_order / save_attempts| PG
  PG -->|broadcast new order| RT
  RT --> K
  RT --> M
  K -->|PATCH status| API
  M --> ADM --> PG
  T --> AUTH
  M --> AUTH
  ADM -->|publish menu| PG
  ADM -->|upload photos| ST
  ST --> CDN
```

## 4. Request paths and why they scale

### 4.1 Customer opens the restaurant (the most frequent request)
`GET /{locale}/r/{slug}` is a statically generated page (ISR) that embeds the
**published menu snapshot** (one JSON document) and links the asset pack.
- Served from Vercel's edge cache. The database is not touched per visitor.
- Cache is invalidated with `revalidateTag('menu:{restaurant_id}')` when the
  manager presses *Publish*.
- Asset files are immutable (content hash in the file name) and cached for a year.

### 4.2 Customer builds a burger or drink
Pure client state (Zustand) driven by the `engine` package. Animations use CSS
transforms only (`translate`, `scale`), so they stay at 60 fps on mid-range phones.
Zero network.

### 4.3 Customer places an order (hot write)
```
POST /api/orders
  body: { restaurant_slug, branch_id, menu_version_id, items[], customer, idempotency_key }
  1. Validate shape (zod). Reject > 30 items, > 64 KB.
  2. Rate limit: 10 orders / minute / IP and 300 / minute / branch.
  3. Load the menu snapshot for menu_version_id (in-memory LRU, falls back to DB).
  4. Recompute every price with the same engine code. Never trust the client total.
  5. RPC place_order(...)  -- one transaction: insert order + order_event,
     unique(idempotency_key) makes double taps harmless.
  6. Broadcast { order_id, number, summary } on channel kitchen:{branch_id}.
  7. Return { order_id, number }.
```
Cost per order: one function invocation and one transaction. A few hundred orders
per minute is comfortable on the smallest paid tiers.

### 4.4 Kitchen screen
Subscribes to `kitchen:{branch_id}` (Realtime **Broadcast**, not Postgres Changes,
so the database does not fan out row changes). On connect or reconnect it fetches
open orders once via `GET /api/kitchen/{branch}/open`, then applies live events.
Status changes go through `PATCH /api/orders/{id}`.

### 4.5 Staff training
- Recipes for the trainee's restaurant come as one cached JSON (like the menu).
- Attempts run entirely on the device. Results are queued in IndexedDB and sent
  in batches (`POST /api/training/attempts`), so training also works on weak Wi-Fi
  in the kitchen and survives refreshes.
- Leaderboards and manager progress read from a **materialized view** refreshed
  every few minutes (pg_cron), not from live aggregate queries.

### 4.6 Capacity notes (Supabase limits to plan around)
- Realtime: on the Pro plan, Realtime allows 500 concurrent connections by default
  (10,000 with no spend cap). Only kitchen screens and manager live boards connect,
  so 500 covers hundreds of branches. Raise the cap before onboarding more.
- Database connections: route handlers use `supabase-js` over HTTP (PostgREST),
  so they do not open Postgres connections. Anything that needs a direct driver
  (migrations, scripts, an ORM) must use the **transaction-mode pooler** URL.
- Plan to start on Supabase Pro + Vercel Pro and upgrade compute only when the
  load test (section 9) says so.

## 5. Data model

```mermaid
erDiagram
  restaurants ||--o{ branches : has
  restaurants ||--o{ memberships : has
  restaurants ||--o{ menu_versions : publishes
  restaurants ||--o{ menu_drafts : edits
  restaurants ||--o{ asset_overrides : uploads
  restaurants ||--o{ training_recipes : defines
  branches ||--o{ orders : receives
  orders ||--o{ order_events : logs
  menu_versions ||--o{ orders : priced_by
  memberships ||--o{ training_attempts : makes
  training_recipes ||--o{ training_attempts : about
  restaurants ||--o{ training_assignments : assigns
```

Key ideas:
- **menu_drafts** is what the admin edits. **menu_versions** are immutable
  published snapshots (`snapshot jsonb`). Orders store `menu_version_id`, so a
  past order can always be re-priced and displayed exactly as ordered.
- **asset packs** live in code/CDN (`/public/packs/<id>/`). A restaurant chooses a
  pack and can override single keys (`asset_overrides`) with uploaded photos.
- **orders.items** is `jsonb` (the built layers with their keys and prices), plus
  `subtotal`, `total`, `currency` in minor units (integers, JOD has 3 decimals).
- **memberships.role**: `owner | manager | staff | kitchen`.
- Full DDL with RLS: `supabase/migrations/0001_init.sql`.

## 6. Engine (`src/engine`) — the heart of the product

Pure TypeScript, no React, no I/O. Used by the browser **and** the server.

```
engine/
  types.ts          Menu, Builder, Ingredient, Layer, Recipe, Attempt…
  stack.ts          burger: add/remove/reorder layers, auto order, stack geometry from manifest (base, stack_height)
  fill.ts           drink: add ml per liquid, clamp to capacity, ice level, toppings
  radial.ts         pizza (later): toppings by half, density
  pricing.ts        price(builderState, menuSnapshot) -> {lines, subtotal}
  upsell.ts         evaluate upsell_rules against state + cart
  titles.ts         fun titles ("Cheese Monster")
  training/score.ts compare attempt vs recipe: order, qty, missing, extra, hints, time
  training/rush.ts  generate rush-hour orders with modifiers
  i18n.ts           pick(name, locale), money(minor, currency, locale)
```

Rules expressions in the seed (`"count(category=='cheese') >= 3"`) are parsed by a
tiny safe evaluator (whitelisted functions only, no `eval`).

## 7. Frontend structure

Next.js App Router + TypeScript + Tailwind (logical properties `ms-`, `me-`,
`ps-`… so RTL/LTR flip automatically) + `next-intl` + Zustand + Motion
(Framer Motion) + zod.

```
app/[locale]/
  page.tsx                       landing (demo picker)
  r/[slug]/page.tsx              customer: presets + start building
  r/[slug]/build/[builder]/      customer builder (burger | drink)
  r/[slug]/cart/                 cart, combo, checkout (no payment in demo)
  r/[slug]/share/[id]/           shareable "my burger" card (OG image)
  train/                         staff home: assigned recipes, progress, badges
  train/[recipe]/[level]/        learn | practice | rush
  kitchen/[branch]/              kitchen screen
  admin/                         menu editor, recipes, staff, reports, publish
api/
  orders/route.ts, orders/[id]/route.ts
  kitchen/[branch]/open/route.ts
  training/attempts/route.ts
  og/burger/route.tsx            share image
```

Builder screen layout (both modes): stage on top (the burger/glass, ~45% of
height), step tabs, options grid, sticky bottom bar (price or score + next).
In RTL the step tabs run right-to-left and the "next" arrow points left.

Fonts: an Arabic-first family with Latin glyphs (e.g. *IBM Plex Sans Arabic* or
*Tajawal*), loaded with `next/font`, `display: swap`.

## 8. Security
- RLS on every table. Public (anon) can only read published snapshots and call
  `place_order` through the API. The service-role key exists only on the server.
- Staff can read their restaurant's recipes and insert their own attempts only.
- Customer-entered text (name, burger name on share cards) goes through a length
  limit and an Arabic + English profanity filter.
- Idempotency keys, rate limits, request size limits on every write.
- Kitchen screens sign in with a `kitchen` role account bound to one branch.

## 9. Proving it doesn't fall over
- `tests/load/k6-orders.js`: ramp to 5,000 virtual users browsing (CDN) and
  300 orders/minute sustained for 10 minutes, with 50 kitchen screens connected.
  Pass: p95 order latency < 800 ms, error rate < 0.5%, no duplicate orders.
- Sentry for errors (client + server), Vercel Analytics for Web Vitals,
  Supabase reports for DB and Realtime connections. Alerts at 70% of each quota.
- Performance budget: builder route ≤ 180 KB JS gzipped, LCP < 2.5 s on 4G,
  next step's assets preloaded while the user is on the current step.

## 10. Out of scope for the demo (designed for, not built)
- Payments. Keep a `PaymentProvider` interface; Jordan options (cash on delivery,
  CliQ, local gateways) need to be checked before choosing.
- Delivery dispatch, printers, POS integrations, native apps.
- Public "learn to cook" mode (training is staff-only for now).

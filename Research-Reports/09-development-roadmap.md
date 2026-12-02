# Report 09 — Development Roadmap

Assumptions (labelled): a small team (2–3 full-stack engineers + 1 designer part-time); durations
are rough planning ranges, not commitments; payment provider availability is unknown until verified.

## Guiding order

1. **Win the first restaurant** with the demo (already in progress), so the platform is built for a
   real customer's menu, not an imagined one.
2. **Build the foundation that is expensive to change later** (tenancy, auth, data model, engine).
3. **Ship the smallest sellable loop:** menu → builder → order → kitchen/bar → paid.
4. **Then** commercial SaaS layer, reports, training, payments, inventory.

## Phase 0 — Pitch demo (in progress, this repository)

Remaining demo phases 3–8 (customer flow, kitchen screen, training, dashboard, editors, tour/PWA,
deploy). **Exit:** owner meeting; collect his real menu, recipes, branches and payment habits.
*Decision gate:* go / adjust / stop.

## Phase 1 — Platform foundation (≈ 3–4 weeks)

- Monorepo (`apps/web`, `packages/engine|db|contracts|ui|packs`), TypeScript strict, Next.js ≥ 16.4.6.
- Start from **Nexlabz Starter (MIT)** or port its pieces: Better Auth (email/phone), organizations,
  roles, invitations, **FORCE RLS + restricted role + `withTenant()` + isolation tests**.
- Host-based tenant resolution (`slug.ourapp.com`), branches, devices, audit events, outbox.
- CI gates: typecheck, lint, unit, isolation tests, `pnpm audit` (no critical/high), licence check,
  secret scanning. Sentry.

**Acceptance:** two test tenants cannot see each other's data in any table (automated); an owner can
sign up, create a branch and invite a manager.

## Phase 2 — Catalog + Customization Engine v2 (≈ 4–5 weeks)

- Extract and generalise `src/engine` into `packages/engine` (Report 08): variants, modifier groups,
  free quantities, rules, combos, recipes, tickets, canonical keys.
- Admin menu editor (Arabic/English side by side), group templates (burger, espresso drink, iced
  drink, smoothie, simple item), live preview on renderers, "86" toggles, publish → immutable menu
  version → CDN revalidation.
- Asset packs + tenant photo overrides with `base`/`stack_height` handles.

**Acceptance:** a burger shop and a coffee shop are both configured **without code changes**; golden
pricing tests + property-based tests pass; server price equals client price for 10,000 random configs.

## Phase 3 — Ordering MVP (≈ 3–4 weeks)

- Storefront per tenant (`/ar`, `/en`, hreflang), presets, burger builder (stack) and barista builder
  (fill), cart, upsells, combos.
- Order channels: dine-in by table QR (optional table PIN) and pickup.
- Place order: validate → rate limit → **server re-price** → transaction with idempotency → event.
- Payments v1: cash and CliQ/bank transfer with cashier confirmation (no gateway yet).
- Live order status page by unguessable token; "ready" notification (web push/SMS later).

**Acceptance:** 8 taps or fewer to order a Classic; works on a mid Android at 390 px in Arabic and
English; Lighthouse ≥ 90 on the builder; no client-side price can change the charged amount.

## Phase 4 — Kitchen & Barista display (≈ 2–3 weeks)

- KDS PWA per branch with stations (grill, fryer, espresso bar, cold bar), realtime channel
  `kds:{branch}`, sound, SLA colours, bump flow, offline catch-up; cashier queue.
- Device registration + staff PIN with lockout.

**Acceptance:** an order appears on the right station in < 1 s; reconnect shows missed tickets; PIN
brute force is blocked after 5 attempts.

## Phase 5 — Commercial SaaS layer (≈ 2–3 weeks)

- Plans and entitlements (branches, staff, monthly orders, premium templates, KDS, custom domain);
  trial → active → past due → grace → suspended.
- Super admin: tenants, plans, manual invoices and activation, impersonation with audit, support notes.
- Custom domains (DNS verification + TLS through the hosting provider).

## Phase 6 — Reports (≈ 2 weeks)

Sales by hour/day, average ticket, top products and add-ons, upsell acceptance, prep times per
station, staff performance; CSV export.

## Phase 7 — Staff training (≈ 2–3 weeks) — differentiator

Port the demo's training mode (learn → practice → rush hour, scores, badges) onto real recipes;
manager readiness table. Recipes come from `recipe_lines`, so training is always in sync with the menu.

## Phase 8 — Payments & growth (after verification)

- Integrate one card gateway **after** confirming merchant onboarding for a Jordanian business,
  fees, JOD settlement and 3-D Secure.
- Coupons/offers, loyalty, customer accounts (opt-in), receipts by WhatsApp/SMS.

## Phase 9 — Operations depth

Inventory with recipe-based depletion and cost snapshots (clean-room from the RMS/Elitale ideas),
waste log, low-stock alerts, food-cost %, kitchen printing (ESC/POS bridge), multi-branch menus.

## Not now (explicitly deferred)

| Item | Reason |
|---|---|
| Delivery dispatch / own courier fleet / aggregator integrations | Heavy ops; partners first |
| POS hardware integrations, fiscal devices | Market-specific; after first customers |
| Native customer app | PWA covers customers; staff app only if push/printing demand it |
| 3D/Spline on ordering screens | Performance and conversion risk |
| Microservices, Kubernetes, Redis cluster | Not needed below hundreds of restaurants |
| Pizza (`radial` renderer) | Secondary market; the engine already allows it later |
| AI menu generation / recommendations | After real usage data exists |
| Franchise/multi-brand consolidation | After single-brand multi-branch works |

## Milestone summary

| Milestone | Contains | Sellable? |
|---|---|---|
| M0 | Demo + owner pitch | Pitch |
| M1 | Phases 1–4 | **Yes — pilot with 1–3 restaurants** (cash/CliQ, QR + pickup, KDS) |
| M2 | + Phase 5–6 | Yes — paid plans, self-serve onboarding |
| M3 | + Phase 7–8 | Differentiated product (training, card payments, loyalty) |
| M4 | + Phase 9 | Operations suite |

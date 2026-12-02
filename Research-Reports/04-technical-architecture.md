# Report 04 — Technical Architecture

Goal: a commercial, multi-tenant restaurant SaaS for burger shops and specialty coffee/cafés,
Arabic-first, that a small team can build, run and secure without over-engineering.

## 1. Architecture principles (derived from the audit)

1. **Server-only data access.** Browsers never query tables directly. Every read/write goes through
   our server (route handlers / server actions) which authorises the user and the tenant.
   *Evidence:* QRMenu's browser → PostgREST model produced a cross-tenant leak through one RLS policy.
2. **Two locks on tenant data.** Application-level authorisation **and** database RLS forced on a
   restricted role, with tests. *Evidence:* Nexlabz is the only repo that does this, and the only one
   where the protection is provable. AtlasQR wrote policies but never activated them.
3. **The server prices every order** with the same pure engine the client uses.
   *Evidence:* QRMenu's Stripe amount trusted client prices; Thaliq/Elitale/Satisfecho re-price.
4. **Building is client-side and free.** Customising a burger or drink makes zero network calls; only
   "place order" writes. *Evidence:* our demo engine; matches our ARCHITECTURE.md.
5. **Realtime only where a screen must update itself** (kitchen, staff boards), never for browsing
   customers. *Evidence:* Thaliq/Smart Menu poll; Satisfecho runs a custom WS bridge; QRMenu uses
   Supabase Realtime.
6. **One codebase, one language (TypeScript)**, modular monolith, no microservices until load or team
   size demands it.

## 2. The seven applications → one modular monolith

| Application | Implementation | Notes |
|---|---|---|
| 1. Public marketing site | Next.js route group `(marketing)` on the apex domain | Static/ISR; pricing, features, signup |
| 2. Customer ordering app | Route group `(store)` resolved by host: `{slug}.ourapp.com` or the tenant's custom domain | Mostly static menu snapshot from CDN + client-side builder; PWA |
| 3. Restaurant admin | Route group `(admin)` at `app.ourapp.com` | Menu, modifiers, branches, staff, reports, branding |
| 4. Kitchen display (KDS) | Route group `(kds)` — full-screen PWA on a tablet | Realtime channel per branch; sound; offline queue |
| 5. Super admin | Route group `(platform)` at `admin.ourapp.com`, separate auth policy (2FA, IP allow-list) | Tenants, plans, invoices, support tools |
| 6. Backend API | Next.js route handlers + server actions; versioned `/api/v1` for mobile and integrations | Shared Zod contracts |
| 7. Billing & subscriptions | Module inside the monolith: plans, entitlements, invoices, provider adapters | Provider-agnostic (see §6) |

Split the customer app into its own deployment **only** if bundle size or traffic isolation requires
it; the monorepo makes that a configuration change.

```
apps/
  web/                 Next.js: (marketing) (store) (admin) (kds) (platform) + /api
  worker/              background jobs (Node) — added when the first async job appears
packages/
  engine/              PURE TS: customization, pricing, rules, kitchen tickets, training (from our demo)
  db/                  Drizzle schema, migrations, RLS policies, seed, withTenant()
  contracts/           Zod schemas shared by web, worker, mobile
  ui/                  shadcn-based components, RTL-safe, brand tokens
  packs/               visual asset packs (manifest contract)
```

## 3. Technology comparison and choices

| Concern | Options compared | Recommendation | Why |
|---|---|---|---|
| Web framework | Next.js 16 · Remix/React Router · Angular (Satisfecho) · Vite SPAs (QRMenu) | **Next.js 16 (App Router)** | SSR/ISR for menus and SEO, server actions, edge middleware for host-based tenancy, best match with audited MIT code (Nexlabz, Crust & Crave). **Pin ≥ 16.4.6** (earlier 16.x have RCE advisories). |
| Language | TypeScript · Python · PHP | **TypeScript strict** end to end | One language for engine, server and client; shared pricing code. |
| Separate backend framework | NestJS (AtlasQR, Guifast) · FastAPI (Satisfecho) · none | **None at first** (route handlers + services layer) | NestJS adds a second deployable and DI ceremony; revisit if a public API/partner ecosystem grows. |
| Database | PostgreSQL · MySQL (RMS) | **PostgreSQL 16+** | RLS, JSONB for snapshots, strong ecosystem. |
| ORM | Prisma 7 · Drizzle | **Drizzle** | SQL-first, first-class RLS/role statements and transaction-local settings (proven in Nexlabz), lighter cold starts. Prisma is acceptable but its RLS story is weaker. |
| Postgres host | Supabase · Neon · RDS | **Supabase or Neon** (decide on region/latency/price) | Supabase adds Realtime + Storage in one vendor; use it **server-side only** (no public table grants). Neon is simpler if realtime/storage come from elsewhere. |
| Auth | Better Auth · Supabase Auth · Auth.js · Clerk | **Better Auth** | Organizations, roles, invitations, sessions in our own DB (Nexlabz). Supabase Auth is fine if Supabase is chosen and we accept its JWT model; Clerk is a paid external dependency with data residency questions. |
| Staff login | Email/password · PIN (Thaliq, Elitale) | **Device-bound PIN** for kitchen/cashier + rate limit + lockout | Fast on shared tablets; PIN only valid on registered devices. |
| Realtime | Supabase Realtime Broadcast · Ably/Pusher · own WebSocket (Satisfecho) · polling | **Supabase Realtime Broadcast** (or Ably) for `kds:{branch}` | Managed, cheap at our scale; fall back to 10 s polling when offline. |
| Cache / queues | Redis + BullMQ (AtlasQR) · Postgres queue (pg-boss / Graphile Worker) · Vercel Cron · Inngest/Trigger.dev | **Postgres-backed queue + Vercel Cron**; Redis later | Avoid running Redis until rate limits/queues need it; Upstash Redis if needed for rate limiting at the edge. |
| Rate limiting | Redis · DB table (Smart Menu) · WAF | **Vercel WAF + Upstash Ratelimit** on auth/order/PIN endpoints | Cheap, edge-level. |
| Object storage | Supabase Storage · Vercel Blob · S3/R2 | **Cloudflare R2 or Supabase Storage** + image CDN | Cheap egress for menu photos; resize to WebP at upload (Thaliq did this client-side). |
| Hosting | Vercel · Cloudflare · Docker on VPS | **Vercel** (web) | Wildcard + custom domains API, preview deployments, WAF. Docker remains possible for on-prem later. |
| Mobile | PWA · Expo/React Native (QRMenu, Smart Menu) · Capacitor | **PWA first**, Expo staff app later | Customers never install; staff need push/printing later. |
| Payments | Stripe · local gateways · CliQ · cash | **Provider interface + cash/CliQ manual first** | See §6 — nothing assumed. |
| Observability | Sentry · OpenTelemetry · Vercel Analytics | **Sentry + Vercel Analytics + structured logs** | Small team, fast feedback. |
| Tests | Vitest · Playwright · k6 | **Vitest (engine ≥ 90 %), Playwright (ar/en, 390 px), isolation tests, k6 for order spikes** | Matches our current demo setup. |

## 4. Multi-tenancy design

**Tenant hierarchy:** `organization (tenant)` → `brand` (optional, for multi-brand groups) →
`branch` → `table`/`station`. Every tenant-owned row carries `tenant_id` (and `branch_id` where
relevant).

**Isolation (defence in depth):**

1. **Request → tenant resolution:** middleware maps host (`slug.ourapp.com`, custom domain) or
   session membership to a `tenant_id`; never trust a tenant id from the client body.
2. **Authorisation service:** `can(user, action, resource)` with role + permission sets (owner,
   manager, cashier, kitchen, barista, waiter, accountant, support).
3. **Database:** `ENABLE` + `FORCE ROW LEVEL SECURITY` on every tenant table; app connects with a
   role that has `NOBYPASSRLS`; every query runs inside `withTenant(tenantId)` setting
   `app.tenant_id` transaction-locally (Nexlabz pattern). Platform-admin tooling uses a separate,
   audited code path.
4. **Tests:** an isolation suite per table ("tenant A cannot read/update/delete B even without a
   WHERE clause"), run in CI against real Postgres.
5. **Storage:** object keys prefixed with `tenant_id/`, signed URLs, server-side upload validation.
6. **Caches/CDN:** menu snapshots keyed by tenant + version; cache invalidation per tenant.

**Custom domains & subdomains:** wildcard `*.ourapp.com` for every tenant; custom domains added via
the hosting provider's domains API with DNS verification and automatic TLS; a `domains` table maps
host → tenant (AtlasQR modelled this; none implemented it).

## 5. Core data model (outline)

```
tenants, brands, branches, domains, memberships, roles, permissions, devices, staff_pins
plans, entitlements, subscriptions, invoices, payments_subscription, usage_counters
menus, menu_versions (immutable snapshots), categories, products, product_variants
modifier_groups, modifier_options, option_rules, recipes, recipe_components, ingredients
asset_packs, asset_overrides
orders, order_items (snapshot JSON + priced lines), order_events, tickets, ticket_items
customers (minimal PII), loyalty_accounts (later)
tables, table_sessions, stations (grill, bar, espresso)
inventory_items, stock_movements (later), waste_logs (later)
audit_events, outbox_events, webhooks
```

`menu_versions.snapshot` (JSONB) is what customers load and what the server re-prices against —
orders reference the version, so historical orders always reprice and print exactly as ordered
(already in our ARCHITECTURE.md).

## 6. Payments and subscriptions (Jordan first, nothing assumed)

**Verified in this research:** none of the payment providers' availability for a Jordan-registered
business. Do not design around any single provider before checking.

**Design:**

- `PaymentProvider` interface: `createIntent`, `confirm`, `refund`, `webhook(verify)`; each tenant
  stores its own provider credentials encrypted.
- **Phase 1 methods:** cash (pay at counter/on delivery) and **CliQ / bank transfer with manual
  confirmation** by the cashier, the same pattern Smart Menu uses with local Libyan methods. Zero
  integration risk.
- **Phase 2:** integrate one card gateway after verifying, with a Jordanian merchant account, which
  of the candidates (international processors and regional gateways) actually onboard the business,
  their fees, settlement currency (JOD) and 3-D Secure support.
- **SaaS subscription billing:** start with invoices + bank transfer/CliQ and manual activation in
  super admin (plans/entitlements enforced in code, Nexlabz/AtlasQR style). Add a merchant-of-record
  (Paddle, Polar, Lemon Squeezy) or a local gateway with tokenisation once its availability for our
  company is confirmed.
- Subscription lifecycle states: `trialing → active → past_due → grace → suspended → cancelled`, with
  feature limits read from `entitlements` (branches, staff, monthly orders, premium templates, KDS,
  custom domain).

## 7. Request paths that keep costs low

| Path | Design |
|---|---|
| Customer opens a menu | Static/ISR page with the published menu snapshot from the CDN; DB untouched per visitor |
| Customer builds a burger/drink | 100 % client-side engine; zero requests; next step's images preloaded |
| Place order | One server action: validate (Zod) → rate limit → load snapshot → **re-price with engine** → one transaction (order + items + event + outbox) with idempotency key → broadcast to `kds:{branch}` |
| Kitchen screen | Subscribe to `kds:{branch}`; on (re)connect fetch open tickets once; status changes through the API |
| Admin edits menu | Draft → publish creates an immutable version → revalidate CDN tag for that tenant |

## 8. Scalability checkpoints (avoid over-engineering)

- 1–200 restaurants: one Next.js deployment, one Postgres, managed realtime, Vercel Cron. No Redis,
  no Kubernetes, no microservices.
- Add a **worker** when emails/reports/webhooks need retries; add **Redis** when rate limiting or
  queues outgrow Postgres; split the **customer app** deployment if its traffic dominates.
- Load test before each sales push (k6: menu browsing from CDN + order spikes + KDS sockets) — script
  already exists in `tests/load/k6-orders.js`.

## 9. What to reuse from the audit

| Need | Take from | How |
|---|---|---|
| Auth, organizations, invitations, enforced RLS, plan limits, billing hooks, tests | **Nexlabz** (MIT) | Start the platform from it (or copy its `withTenant`, RLS migrations and tests) |
| Session/CSRF hardening ideas, entitlements fail-closed, outbox, audit, QR resolver | **AtlasQR** (MIT) | Port specific modules with notice |
| Subscription webhook lifecycle, activity log | **Next.js SaaS Starter** (MIT) | Pattern reference |
| Bilingual routing + hreflang + RTL SEO, option-group pricing, cinematic storefront patterns | **Crust & Crave** (MIT) | Port the i18n/SEO approach and selected motion components |
| Customization engine, visual builders, asset-pack contract, training scorer | **This repository** | Extract `src/engine` into `packages/engine` |
| Operations flows (KDS stations, table sessions, bills, recipes/food cost) | Satisfecho, Thaliq, Elitale, RMS | **Clean-room** from functional specs only (licences) |

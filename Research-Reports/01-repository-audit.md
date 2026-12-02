# Report 01 — Repository Audit

All 13 repositories were available and cloned successfully on 2 December 2026. None was
archived or unreachable. "Commits in window" counts commits in a 50-deep shallow clone (merge
commits can pull in more history), so it indicates recent activity, not lifetime size.

Status labels used for features: **Verified** (in code), **Partial**, **UI only**,
**Planned/README only**, **Missing**.

---

## Summary table

| # | Repository | Licence | Last commit | Main stack | LOC (approx.) | Tests | One-line verdict |
|---|---|---|---|---|---|---|---|
| 1 | QRMenu | **None** | 2026-09-08 | Vite/React SPAs + Expo + Supabase | 62k | 0 | Best product/workflow reference; critical security flaws; not reusable |
| 2 | AtlasQR | MIT | 2026-08-29 | Next 16 + NestJS/Fastify + Drizzle + Redis/BullMQ | 11k | 8 files | Best-documented SaaS skeleton for menus; no ordering; RLS not active |
| 3 | Thaliq | **None** | 2026-08-25 | Next 16 + Supabase | 7k | 0 | Compact, sensible restaurant OS (KDS by polling); not reusable |
| 4 | Satisfecho POS | **AGPL-3.0** | 2026-12-01 | FastAPI + Angular + Postgres + Redis + WS | 155k | 140 files | Most complete operations system; AGPL; different stack |
| 5 | Elitale Restro | **AGPL-3.0** | 2026-11-12 | Next 16 + Prisma 7 | 40k | 94 files | Well-layered single-restaurant POS/KDS/inventory; AGPL |
| 6 | Smart Menu | **Proprietary** | 2026-11-06 | Next 16 + Prisma 7 + Expo | 137k | 236 files | Best Arabic SaaS and security; any use forbidden |
| 7 | Restaurant Mgmt System | **Unclear** | 2026-11-02 | Laravel 12 + MySQL | 7k | ~1 | Clean recipe→inventory→cost logic; API only |
| 8 | Crust & Crave | MIT | 2026-11-15 | Next 16 + GSAP + Framer Motion | 7k | 5 e2e | Best cinematic bilingual storefront; front-end only |
| 9 | Crispy | **None** | 2026-08-16 | (React/Vite declared) | 0 | 0 | **Source code is not in the repository** |
| 10 | Pizzalio | **None** | 2026-08-25 | Vanilla HTML/CSS/JS | 1k | 0 | Playful drag-and-drop pizza page; not reusable |
| 11 | Next.js SaaS Starter | MIT | 2025-12-11 | Next 15 canary + Drizzle + Stripe | 3.7k | 0 | Clean minimal billing/teams reference |
| 12 | Nexlabz Starter | MIT | 2026-11-02 | Next 16 + Better Auth + Drizzle + Polar | 4.4k | 10 files | **Only repo with enforced, tested database tenant isolation** |
| 13 | Guifast MT Starter | MIT | 2026-06-30 | Next 16 + NestJS + Prisma | 3.2k | 9 files | Clean API-layer tenancy/RBAC/audit reference |

---

## 1. QRMenu — `Asror-hub/QRMenu`

| Point | Finding |
|---|---|
| 1. Availability / activity | Available. Last commit 2026-09-08; 15 commits in window. |
| 2. Licence | **No LICENSE file, no licence field.** Default copyright applies: all rights reserved. |
| 3. Stack | React 19 + Vite + React Router + styled-components (4 SPAs on Cloudflare Workers); Expo 54 / React Native 0.81 staff app; Supabase (Postgres, RLS, Auth, Realtime, Deno Edge Functions); Stripe Checkout; Cloudinary. |
| 4. Architecture | `company/` marketing, `admin/` restaurant dashboard, `customer/` guest QR menu + website, `platform/` super admin, `mobile/` staff app, `supabase/` (schema, RLS, 40+ migrations, 6 edge functions), `scripts/pos-bridge` (ESC/POS printing). No custom API server. |
| 5. Folder structure | One folder per app; each app has its own `package.json`. |
| 6. Frontend | Very large page components: `customer/src/pages/CustomerMenu.jsx` is **6,582 lines**; `mobile/app/(app)/submit-order.tsx` 5,387 lines. |
| 7. Backend | Supabase only; edge functions for provisioning, checkout, Stripe webhook, POS forwarding, image deletion. |
| 8. Database | `restaurants`, `restaurant_hours`, `tables`, `categories`, `menu_items`, `orders` (items stored as JSON), reservations, feedback, platform subscriptions (migrations 033–039). No modifier tables. |
| 9. Authentication | Supabase Auth (email). Owner login is also used by staff on mobile. |
| 10. Authorization / roles | Owner per restaurant (`owner_id = auth.uid()`); platform admin (migration 039). No staff role model in RLS. |
| 11. Tenant isolation | RLS by `restaurant_id → owner_id`. **Broken for orders** (see Security). |
| 12. API | Supabase PostgREST from browsers + edge functions. |
| 13. Realtime | **Verified**: Supabase Realtime on orders/reservations/feedback (33 mentions). |
| 14. UI components | Hand-built styled-components; no design system package. |
| 15. Responsive | Desktop, tablet and mobile admin screenshots; separate native app. |
| 16. Arabic / RTL | **Missing.** Languages EN/RU/UZ only. |
| 17. Tests | **None.** No CI. |
| 18. Security | **Critical:** anonymous users can read all active orders of all restaurants, including customer name, phone and delivery address; anonymous order insert with `WITH CHECK (true)`; Stripe amount computed from client-written prices. Service-role key correctly kept in edge functions. |
| 19. Dependencies | `npm audit` (admin): 10 high, 2 moderate (react-router, rollup, postcss, nanoid…). |
| 20. Deployment | Cloudflare Workers (web), EAS builds (mobile), Supabase project. |

**Feature verification:** QR table ordering — Verified. Live order status (pending → accepted →
ready → finish) — Verified. Super admin with plans and payments — Verified (platform app + migration
038). Restaurant provisioning — Verified (edge function). Stripe checkout — Verified (but trusts
client prices). Reservations, feedback — Verified. POS webhook + printing bridge — Verified.
Branches — **Missing** (single location). Modifiers/customization — **Missing**.

**Verdict:** the best **product and workflow reference** (how a multi-app restaurant SaaS is
organised end to end). Code cannot be reused (no licence) and its security model must not be copied.

---

## 2. AtlasQR — `ildrm/atlas-qr-menu-service`

| Point | Finding |
|---|---|
| 1. Activity | Last commit 2026-08-29; only **5 commits** over 3 days (2026-08-26 → 08-29). Single author; README links a "master implementation prompt" (likely AI-assisted generation). |
| 2. Licence | **MIT** © 2026 Shahin ILDEREMI. |
| 3. Stack | pnpm + Turborepo; Next 16 + React 19 + Tailwind 4 + TanStack Query; NestJS 11 on Fastify; BullMQ worker; Drizzle 0.45; PostgreSQL 17; Redis 8; MinIO + Mailpit in Docker Compose; Zod contracts; Vitest + Playwright. |
| 4. Architecture | `apps/web` (owner dashboard + public catalog), `apps/api` (REST + QR resolver + OpenAPI), `apps/worker` (outbox/analytics), `packages/contracts`, `packages/database`. Outbox pattern for events. |
| 5. Structure | Clean monorepo, shared Zod contracts between web and API. |
| 6. Frontend | Dashboard + public catalog (SSR metadata, structured data, search, variants, favourites, share, PWA service worker, offline page). |
| 7. Backend | NestJS modules: auth, business, catalog, public-catalog, qr, analytics, entitlements, health. |
| 8. Database | **38 tables verified**: organizations, businesses, business_types, branches, catalogs, catalog_branches, categories (+translations), items (+translations), variants, **option_groups (min_selections / max_selections)**, options, attribute definitions/values, availability rules, branch item overrides, media, themes, campaigns, qr_codes, qr_scans, analytics, plans, plan_entitlements, subscriptions, feature_flags, users, sessions, memberships, roles, invitations, api_keys, webhooks, notifications, domains, audit_events, outbox_events. |
| 9. Authentication | **Verified:** Argon2id, opaque hashed session tokens in DB, httpOnly SameSite=Lax cookies, CSRF double-submit, rate limits, session revocation. |
| 10. Authorization | Roles with permission arrays + memberships with branch scope, checked by a session guard per business. |
| 11. Tenant isolation | Application-level membership checks. RLS policies exist in migrations 0001/0002 **but the API never sets the tenant setting and connects as the owner role**, so RLS does not protect anything at runtime. The repo's own traceability document says so ("Restricted-role RLS runtime — Foundation"). |
| 12. API | REST + OpenAPI UI (non-production); Zod contracts. |
| 13. Realtime | None. |
| 14. UI components | Custom components with Tailwind; Recharts. |
| 15. Responsive | Desktop + mobile Playwright projects. |
| 16. Arabic / RTL | Partial: public catalog switches `dir` for RTL locales; translations tables. |
| 17. Tests | 8 test files (domain rules, session guard, privacy, health, contracts) + 1 e2e flow; CI with Postgres + Redis services. |
| 18. Security | Strong session/CSRF design; RLS inactive; dependency issues (below). |
| 19. Dependencies | `pnpm audit`: 4 critical (cross-spawn, next 16.3.x RCE range), 27 high (fastify, @nestjs/platform-fastify, sharp…). Upgrade needed. |
| 20. Deployment | Docker Compose locally; production needs API, worker, Postgres, Redis, object storage. |

**Feature verification:** onboarding (4 steps) — Verified; catalog publish — Verified; dynamic QR
with re-pointable destination — Verified; plans/entitlements fail-closed — Verified; billing
checkout/webhooks — **Planned (provider-gated)**; media upload — **Missing** (schema only);
invitations — schema only; custom domains — model only. **Orders, cart, checkout, kitchen, POS,
payments — Missing** (it is a menu/catalog SaaS, not an ordering system).

**Verdict:** the best-documented **SaaS skeleton for menu catalogs** among the restaurant repos and
MIT-licensed, so patterns and code can be reused with attribution. It is **not** a foundation for
ordering: it lacks the whole order/kitchen/payment domain, its RLS is not enforced, and its history
is three days long. Its operational footprint (NestJS + worker + Redis + MinIO) is heavier than a
first commercial release needs.

---

## 3. Thaliq — `Samirsain/Thaliq`

| Point | Finding |
|---|---|
| 1. Activity | Last commit 2026-08-25; 11 commits since 2026-08-14. |
| 2. Licence | **No LICENSE file.** All rights reserved by default. |
| 3. Stack | Next 16.3 (App Router, `proxy.ts`) + React 19 + Tailwind 4 + shadcn/ui + Supabase (`@supabase/ssr`). |
| 4. Architecture | Single Next app: `/menu/[restaurant]/[branch]/[table]` guest menu, `/dashboard/*` owner, `/staff/{kitchen,waiter,cashier}` staff, `/admin/*` platform admin; server actions per domain. |
| 5. Structure | `src/app/actions/*` (auth, menu, orders, staff, tables…), `src/components/{dashboard,menu,staff,ui}`, `src/lib/supabase/*`. |
| 6. Frontend | shadcn/ui components; 11 menu templates (3 free, 8 premium) via a `--brand` CSS variable. |
| 7. Backend | Server actions with the user's Supabase session; service-role client only on the server for staff PIN sessions and platform admin. |
| 8. Database | **33 tables verified** including branches, restaurant_members, staff, restaurant_tables, table_sessions, menu_variants, menu_addons, offers, coupons, combos, orders, order_items, order_status_history, bills, payments, waiter_requests, subscription_plans, subscriptions, loyalty_points. |
| 9. Authentication | Owners: Supabase Auth. Staff: role + **4-digit PIN** (scrypt, constant-time compare) → HMAC-signed httpOnly cookie, 12 h. |
| 10. Authorization | Owner/manager membership; staff roles waiter/kitchen/cashier; platform admins table. |
| 11. Tenant isolation | **RLS enabled on all 33 tables** (62 policies) + storage RLS by restaurant folder; service-role queries filter by the staff session's restaurant and branch (verified in kitchen page). |
| 12. API | Server actions; no public REST API. |
| 13. Realtime | **Polling**, not realtime: `AutoRefresh` calls `router.refresh()` on an interval. |
| 14–15. UI / responsive | shadcn; mobile-first guest menu. |
| 16. Arabic / RTL | **Missing.** India-specific (UPI). |
| 17. Tests | **None.** No CI. |
| 18. Security | Good: server-side re-pricing of every order line and coupon. **High:** 4-digit staff PIN with no rate limiting or lockout found. |
| 19. Dependencies | `npm audit`: 2 critical (cross-spawn, next 16.3.1 RCE range), 5 high. |
| 20. Deployment | Vercel + Supabase. |

**Feature verification:** full ordering loop with live tracking — Verified; KDS — Verified (polling);
waiter call and bill requests — Verified; cashier bills + UPI QR — Verified; variants + add-ons —
Verified (flat add-ons, no min/max groups); coupons/offers — Verified; templates/branding — Verified;
plans — Verified (seeded, gating); platform admin pages — Verified; loyalty — schema only.

**Verdict:** a readable, correctly-shaped restaurant OS (branches, table sessions, KDS, bills, staff
roles, server repricing). No licence, so reference only.

---

## 4. Satisfecho POS ("POS2") — `satisfecho/pos`

| Point | Finding |
|---|---|
| 1. Activity | Very active: last commit 2026-12-01, versioned releases (2.2.3), CHANGELOG, ROADMAP, ~570 Markdown design docs. Commercial hosted version by Amvara Consulting S.L. |
| 2. Licence | **AGPL-3.0.** |
| 3. Stack | FastAPI + SQLModel (Python), Angular 22 SPA, PostgreSQL 18, Redis 7, custom WebSocket bridge, Docker Compose + HAProxy + certbot. |
| 4. Architecture | `back/` API (note: `back/app/main.py` is **19,219 lines**), `front/` Angular, `ws-bridge/`, static tenant sites under `front/sites/`. |
| 8. Database | 64 table classes verified: Tenant (+TenantMixin), users with OTP recovery, login events, tables/table groups, orders with item-level status, payments, change events, kitchen stations, product questions, inventory, loyalty (incl. Apple Wallet), restaurant groups, fiscal invoices, TSE, delivery integrations, staff contracts, opening hours… |
| 9–10. Auth & roles | Configurable roles (owner, admin, kitchen, bartender, waiter, receptionist, accountant, courier) + permissions; OTP recovery; login captcha; platform operator and supplier (provider) portals. |
| 11. Tenant isolation | Application-level `tenant_id` filters (751 references in `main.py`); no database RLS. |
| 13. Realtime | **Verified**: WebSocket bridge with token auth for orders and kitchen. |
| 16. Arabic / RTL | Partial: `front/public/i18n/ar.json` and `ur.json` exist; README lists Urdu as the RTL language. |
| 17. Tests | 136 pytest files + 4 Angular specs. CI only a deploy workflow. |
| 18. Security | Rate limits (Redis), captcha after failed logins, table PIN rate limiting, cents-based server prices. |
| 19. Dependencies | Not audited (Python/Angular workspace needs install). |
| 20. Deployment | Self-hosted Docker Compose (designed for it). |

**Feature verification (README + models consistent):** POS payments (cash, card terminal, Stripe,
Revolut), KDS with stations and SLA, tables + QR + guest PIN, reservations + waitlist, inventory,
fiscal invoicing, delivery + courier portal, restaurant groups, SaaS paywall, platform operator.
**Customization:** product "questions" (single choice such as doneness) and free-text order-line
modifiers (remove/add/substitute) — **no priced modifier groups**, no visual builder.

**Verdict:** the most complete **operations** reference. AGPL plus a Python/Angular stack and a
monolithic API make it unsuitable as our code base unless we accept AGPL obligations or buy a
commercial licence.

---

## 5. Elitale Restro — `tirforge/restro`

| Point | Finding |
|---|---|
| 1. Activity | Last commit 2026-11-12; active. |
| 2. Licence | **AGPL-3.0-only.** |
| 3. Stack | Next 16.2 (RSC, React Compiler) + React 19 + Tailwind 4 + shadcn/@base-ui + Prisma 7 + Postgres + Zod + jose sessions + Twilio SMS OTP + Supabase Storage + `upiqr`; Vitest; CI; Vercel. |
| 4. Architecture | Strict layering UI → Server Actions → Services → Repositories → DB. |
| 8. Database | 24 models verified, including **ModifierGroup {minSelect, maxSelect, isRequired}**, Modifier {priceDelta}, MenuItemModifierGroup, MenuItemVariant, DiningTable, Order, OrderItemModifier, Payment, StockItem, StockMovement, **RecipeComponent** (recipe-based stock depletion), Staff. |
| 9–10. Auth & roles | Manager phone OTP/PIN; staff PIN for waiter/kitchen; guest phone OTP for self-ordering. |
| 11. Tenant isolation | `restaurantId` scoping in repositories; one restaurant per owner; no plans, billing or super admin → not SaaS-ready. |
| 13. Realtime | Not found (auto-refresh). |
| 16. Arabic / RTL | Missing (India: GST, UPI, Hindi voice alerts). |
| 17. Tests | 94 spec/test files beside actions, services and repositories. |
| 19. Dependencies | `npm audit`: 3 critical (cross-spawn, next 16.2.10, proxy-addr), 24 high. |

Note: its README publishes demo credentials and payment identifiers for the demo instance (not
repeated here).

**Verdict:** the best example of **proper modifier groups + recipe-based inventory** in a modern
Next.js code base, but AGPL and single-tenant. Reference only.

---

## 6. Smart Menu — `ahmadmedo1012/Smart-Menu`

| Point | Finding |
|---|---|
| 1. Activity | Last commit 2026-11-06; very active; Arabic commit messages; production at a Libyan domain. |
| 2. Licence | **Proprietary.** "No license or other right … to use, copy, modify, … deploy, or create derivative works." Viewing or cloning grants no right to run it. |
| 3. Stack | Next 16.4 + React 19.3 + Tailwind 3.4 + motion 12 + Zustand + TanStack Query + Prisma 7 + Neon Postgres + Vercel (Blob, Cron) + Expo 58 companion app. |
| 8. Database | 28 models: User, UserRestaurant, SubscriptionPlan, Restaurant, MenuCategory, MenuItem, ModifierGroup {minSelect, maxSelect, required}, ModifierOption {priceDelta}, ModifierTemplate, Order, LoyaltyCard, Referral, Review, AuditLog, Session, SubscriptionPayment, RateLimitEntry, SystemEvent, Telegram/WhatsApp configs… |
| 9–11. Auth / roles / tenancy | Cookie sessions with two-layer verification; per-user permissions; memberships (UserRestaurant); app-level isolation (no RLS). |
| 13. Realtime | Owner app polls every 15 s; orders are sent to **WhatsApp** (no in-app kitchen flow). |
| 16. Arabic / RTL | **Excellent**: Arabic-first (735 files contain Arabic), RTL from the first frame including the mobile app. |
| 17. Tests | 236 test files (commit log reports 3,200+ tests), Playwright, Maestro mobile e2e, nightly flake job. |
| 18. Security | Strongest of all: CSP with nonces, double CSRF (cookie + Origin), HSTS, DB-backed rate limiting on public routes, Zod everywhere. |
| 19. Dependencies | `pnpm audit`: 1 critical (cross-spawn, dev), 3 high. |

**Verdict:** the best **Arabic-first SaaS** reference (UX writing, RTL, local payments with manual
approval, plan enforcement, hardening). Its licence forbids any use. Learn from it; do not copy.
A commercial licence or partnership could be explored with the author.

---

## 7. Restaurant Management System — `devnova-team/restaurant-management-system`

| Point | Finding |
|---|---|
| 1. Activity | Last commit 2026-11-02; PR-based team workflow (#52). |
| 2. Licence | **Unclear.** No LICENSE file. `composer.json` still says `"name": "laravel/laravel", "license": "MIT"` — inherited from the Laravel skeleton, not a deliberate grant. Treat as unlicensed until confirmed. |
| 3. Stack | Laravel 12 + MySQL + Sanctum tokens; Flutter client in another repository (not audited). |
| 4. Architecture | Thin controllers → services → repositories, Form Requests, API Resources; "the API contract is the single source of truth". |
| 8. Database | Restaurant, Staff, MenuItem, Ingredient, MenuItemIngredient, Order, OrderItem, **OrderItemIngredientUsage (cost snapshot)**, Invoice. |
| 10. Roles | owner, cashier, kitchen. |
| 11. Tenant isolation | Global Eloquent `TenantScope` that **only applies when a user is authenticated**; public guest paths must scope manually (risk). |
| 13. Realtime | None. |
| 16. Arabic | API error messages in Arabic; no UI here. |
| 17. Tests | One real test (invoices) + examples. No CI. |
| 18. Security | Route throttles (5/min login, 20–60/min elsewhere), unguessable guest tracking tokens. |

**Verdict:** small but valuable **domain logic reference**: atomic recipe deduction + cost snapshot +
food-cost analytics. Different stack; licence unclear.

---

## 8. Crust & Crave — `Eslamraafat1/New-Restaurant`

| Point | Finding |
|---|---|
| 1. Activity | Last commit 2026-11-15. |
| 2. Licence | **MIT** © 2026 Eslam Raafat. |
| 3. Stack | Next 16.4.3, React 19.3, Tailwind 4, GSAP 3.15 (ScrollTrigger), Framer Motion 14.7, Playwright. |
| 4. Architecture | Front-end only ("orders are simulated"); typed API layer `lib/api/*` switchable between demo data and a REST backend; `docs/BACKEND_INTEGRATION.md` contract. |
| 6. Frontend | Cinematic home (GSAP scenes, pizza assembly on scroll, cursor/magnetic/curtain effects), filterable menu (32 demo products), product page with live customiser, cart drawer, checkout, order success. |
| 8. Data model | **OptionGroup {kind single/multi, required, max, choices[{price, available}]}**, product defaults included for free, `unitPrice`, `validateConfig`, `configKey` (cart line merge), coupons and free-delivery threshold. |
| Visual customization | Hand-drawn inline SVG per product family. **Burger SVG has only five boolean layers** (double, cheese, lettuce, tomato, bacon); no drink visual; layers are JSX, not data-driven assets. |
| 13. Realtime | None. |
| 16. Arabic / RTL | **Verified, well done**: `/[lang]` routes (en/ar), `<html dir>` per locale, hreflang, per-locale canonical URLs and sitemap alternates. |
| 17. Tests | 5 Playwright specs (flows, i18n, preferences, SEO, smoke) in CI; no unit tests. |
| 18. Security | No backend surface; `dangerouslySetInnerHTML` only for JSON-LD and a theme pre-hydration script (acceptable). |
| 19. Dependencies | 1 critical (cross-spawn, dev), 8 moderate. |
| "Admin" | **UI only** (an informational page). |

**Verdict:** the strongest **MIT reference for a cinematic, bilingual storefront** and a generic
option-group pricing model. Not deep enough for burger stacking or a coffee builder; no backend.

---

## 9. Crispy — `mahamft/crispy-one-bite-infinite-cravings`

- **Licence:** none.
- **Repository content (verified with `git ls-files`): 5 files only** — `README.md`, `index.html`,
  `package.json`, `package-lock.json`, `vite.config.js`. `index.html` loads `/src/main.jsx`, which is
  **not committed**. There is no `src/`, no `public/`, no images.
- The README describes a cinematic burger-assembly intro (per-ingredient physics, 3D turntable built
  from seven layer images with `preserve-3d`, reduced-motion skip). **None of it can be verified from
  the repository**; every feature is "README only".
- **Verdict:** design inspiration only (the concept is excellent and matches our direction). No code,
  no assets, no licence.

---

## 10. Pizzalio — `chyrkov/pizza-project`

- **Licence:** none. Companion to a YouTube tutorial by the author.
- Static HTML/CSS/vanilla JS (`js/app.js` 913 lines) with CSS design tokens (colors, motion, radius,
  spacing, typography).
- **Builder (verified):** ingredient catalogue with `layer` (sauce, cheese) vs scattered toppings with
  a `size`; S/M/L sizes and crusts with prices (floats); drag-and-drop toppings onto the pizza.
- Data includes **pork items** (salame, prosciutto, pancetta) — not halal-safe.
- 16 images (people and pizza photos 1536×1024 plus WebP variants), licence unknown.
- **Generalisation to burgers/drinks:** the *concept* of "layered" vs "scattered" placement maps to a
  radial (pizza) renderer; the DOM code does not generalise to stacking or liquid filling.
- **Verdict:** secondary reference for playful drag-and-drop; not reusable.

---

## 11. Next.js SaaS Starter — `nextjs/saas-starter`

- **Licence:** MIT © 2025 Vercel. Last commit 2025-12-11 (security bump to a Next 15.6 **canary**).
- **Verified:** users, teams, team_members (owner/member), activity_logs (sign-up, sign-in,
  password change, account deletion, team create, invite, accept), invitations; JWT session cookie
  (`jose`) with bcrypt passwords; Stripe Checkout + Billing Portal (auto-created configuration) +
  signed webhook updating the team's plan and subscription status; middleware-protected dashboard.
- **Missing:** tests, CI, rate limiting, explicit CSRF tokens, email sending, multi-tenant data
  isolation beyond team rows, i18n/RTL.
- **Dependencies:** 2 critical (shell-quote, tar), 35 high (including the pinned Next canary and
  drizzle-orm).
- **Verdict:** a tidy reference for the subscription lifecycle (checkout → webhook → status) and an
  activity log. Not a restaurant foundation. Stripe availability for a Jordan-based business must be
  verified separately.

---

## 12. Nexlabz Starter — `nexlabz/starter`

- **Licence:** MIT © 2026 Nexlabz. Last commit 2026-11-02 (PR-based).
- **Stack:** Next 16.4 + React 19.3 + Tailwind 4 + **Better Auth 1.7** (email/password, optional
  Google, organizations, roles, invitations) + Drizzle + Postgres + **Polar** (subscriptions and one-time
  purchases per organization) + Resend + Vercel Analytics; typed env validation; `/api/health`.
- **Tenant isolation (verified):** tenant tables have RLS **ENABLED and FORCED**; a restricted role
  `app_rls` (NOLOGIN, NOBYPASSRLS); every tenant query runs inside `withTenant()` which sets
  `app.org_id` and `SET LOCAL ROLE app_rls` in a transaction; `tests/tenant-isolation.test.ts` proves a
  tenant cannot read another tenant's rows even with no `WHERE` clause.
- **Tests:** 10 files (tenant isolation, plan limits, billing events, usage, team, delete guards…);
  CI and deploy workflows.
- **Dependencies:** 1 critical (cross-spawn via ESLint, dev only), 10 moderate.
- **Missing:** restaurant domain, i18n/RTL.
- **Verdict:** the strongest **MIT infrastructure base** for a Next.js multi-tenant SaaS: auth,
  organizations, enforced database isolation, plan limits and billing hooks, all tested.

---

## 13. Guifast Multi-Tenant SaaS Starter — `guifast/multi-tenant-saas-starter`

- **Licence:** MIT © 2026 Guilherme Fath. Last commit 2026-06-30 (4 commits).
- **Stack:** Turborepo; Next 16.1 web + NestJS 11 API + Prisma 6.19 + Postgres; bcryptjs, helmet,
  CSRF, rate limits; Dockerfiles + Compose; CI.
- **Verified:** tenants, memberships, RBAC (owner … viewer), invitations, sample "projects" domain,
  audit logs, workspace switcher; services take `tenantId` and assert membership (application-level
  isolation, no RLS); 9 test files including an API integration spec. README admits there is no
  browser e2e suite yet.
- **Dependencies:** 6 critical (cross-spawn, next 16.1.0, proxy-addr), 68 high — needs upgrading.
- **Verdict:** clean reference for API-layer tenancy, RBAC and audit logging with NestJS; less
  complete than Nexlabz for a Next.js-only stack, and no billing.

---

## Internal reference (not part of the list): this repository's demo engine

The demo in this repository (`src/engine`, phase 2) already contains a pure, tested customization
engine for **stacked burgers** (manifest-driven geometry, auto stack order, single/double/triple,
validation, realistic height) and **filled drinks** (base presets, syrups sink / shots float, capacity
clamp), integer-minor-unit pricing, a safe rule language for upsells and fun titles, and a training
scorer — 82 unit tests, 99.6 % line coverage, 0 known dependency vulnerabilities. None of the 13
repositories has a data-driven visual builder at this depth; this is directly relevant to Reports
08 and 10.

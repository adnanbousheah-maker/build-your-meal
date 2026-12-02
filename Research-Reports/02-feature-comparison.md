# Report 02 — Feature Comparison & Scoring

Legend: ✅ verified in code · 🟡 partial · 🖼 UI only · 📄 README/planned only · ❌ missing ·
❓ not verified in this research (neither confirmed nor ruled out) · — not applicable. Abbreviations: QRM QRMenu · ATL AtlasQR · THA Thaliq · SAT Satisfecho ·
ELI Elitale · SMM Smart Menu · RMS Restaurant Mgmt System · C&C Crust & Crave · CRI Crispy ·
PIZ Pizzalio · NSS Next.js SaaS Starter · NEX Nexlabz · GUI Guifast.

## A. Feature matrix

### Platform / SaaS

| Feature | QRM | ATL | THA | SAT | ELI | SMM | RMS | C&C | CRI | PIZ | NSS | NEX | GUI |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Multi-tenant data model | ✅ | ✅ | ✅ | ✅ | 🟡¹ | ✅ | ✅ | ❌ | ❌ | ❌ | 🟡² | ✅ | ✅ |
| Database-enforced isolation (RLS active) | 🟡³ | ❌⁴ | ✅ | ❌ | ❌ | ❌ | ❌ | — | — | — | ❌ | ✅ | ❌ |
| Isolation tests | ❌ | 🟡 | ❌ | 🟡 | ❓ | ❓ | ❌ | — | — | — | ❌ | ✅ | ✅ |
| Super admin / platform operator | ✅ | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Self-service onboarding | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Plans & limits enforcement | 🟡 | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | 🟡 | ✅ | ❌ |
| Billing provider integration | ✅ Stripe | 📄 | ❌ | ✅ Stripe/Revolut | ❌ | 🟡 manual local | ❌ | ❌ | ❌ | ❌ | ✅ Stripe | ✅ Polar | ❌ |
| Custom domains / subdomains | ❌ | 📄 | ❌ | 🟡 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Audit / activity log | ❌ | ✅ | 🟡 | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❓ | ✅ |
| Roles & permissions | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | 🟡 | ✅ | ✅ |
| Branches | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | 🖼 | ❌ | ❌ | ❌ | ❌ | ❌ |

¹ one restaurant per owner · ² team rows only · ³ RLS present but an anonymous policy leaks orders
across tenants · ⁴ policies written but never activated at runtime.

### Menu & customization

| Feature | QRM | ATL | THA | SAT | ELI | SMM | RMS | C&C | CRI | PIZ | NSS | NEX | GUI |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Categories / items | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 📄 | ✅ | ❌ | ❌ | ❌ |
| Translations in data | ❓ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Variants (size etc.) | ❌ | ✅ | ✅ | ❓ | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Modifier groups with min/max/required | ❌ | ✅⁵ | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ | 🟡 | ❌ | ❌ | ❌ |
| Price deltas per option | ❌ | 🟡 | ✅ | 🟡 | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Included defaults (free) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Ingredient removal ("no onion") | ❌ | ❌ | ❌ | ✅⁶ | ❌ | ❌ | ❌ | 🟡 | ❌ | ❌ | ❌ | ❌ | ❌ |
| Visual burger builder | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🟡⁷ | 📄 | ❌ | ❌ | ❌ | ❌ |
| Visual drink builder | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Combos / meals | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Availability / "86" | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

⁵ display only (no ordering) · ⁶ free-text line modifiers · ⁷ five boolean layers only.

### Ordering & operations

| Feature | QRM | ATL | THA | SAT | ELI | SMM | RMS | C&C | CRI | PIZ | NSS | NEX | GUI |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cart & checkout | ✅ | ❌ | ✅ | ✅ | ✅ | ✅⁸ | ✅ | 🖼 | 📄 | 🖼 | ❌ | ❌ | ❌ |
| Server-side re-pricing | ❌ | — | ✅ | ✅ | ❓ | ❓ | ❓ | ❌ | ❌ | ❌ | — | — | — |
| Order lifecycle & history | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Kitchen display (KDS) | 🟡⁹ | ❌ | ✅ | ✅ | ✅ | ❌ | 🟡¹⁰ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Realtime push | ✅ | ❌ | ❌ poll | ✅ WS | ❌ | ❌ poll | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Tables & table QR | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| POS / cashier | 🟡 | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Online payments | ✅ | ❌ | 🟡 UPI | ✅ | 🟡 UPI | 🟡 subs only | 🟡 COD | ❌ | ❌ | ❌ | ✅ subs | ✅ subs | ❌ |
| Delivery / takeaway | ✅ | ❌ | ❌ | ✅ | ❌ | 🟡 | ✅ | 🖼 | ❌ | ❌ | ❌ | ❌ | ❌ |
| Reservations | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Inventory / recipes / food cost | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Staff PIN login | ❌ | ❌ | ✅ | 🟡 | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Reports / analytics | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Loyalty | ❌ | ❌ | 🟡 | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Printing (kitchen tickets) | ✅ | ❌ | ❌ | ✅ | 🟡 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

⁸ cart sent to WhatsApp · ⁹ order inbox + POS printing bridge · ¹⁰ kitchen states via API, no screen.

### Experience & quality

| Feature | QRM | ATL | THA | SAT | ELI | SMM | RMS | C&C | CRI | PIZ | NSS | NEX | GUI |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Arabic UI / RTL | ❌ | 🟡 | ❌ | 🟡 | ❌ | ✅ | 🟡¹¹ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Premium motion / animation | 🟡 | ❌ | ❌ | ❌ | ❌ | ✅ | — | ✅ | 📄 | ✅ | ❌ | ❌ | ❌ |
| PWA / offline | ❌ | ✅ | ❌ | ❌ | ❌ | ❓ | — | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Native / Expo app | ✅ | ❌ | ❌ | ❌ | 🟡¹² | ✅ | 📄 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Automated tests | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ | 🟡 | ✅ e2e | ❌ | ❌ | ❌ | ✅ | ✅ |
| CI | ❌ | ✅ | ❌ | 🟡 | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ |

¹¹ Arabic API messages · ¹² mobile API routes for an app.

## B. Scores (0–10)

Scores are deliberately conservative. A score is about the **repository as found**, not its
potential.

| Repository | SaaS | Multi-tenant | Security | Code quality | Customer UX | Burger fit | Coffee fit | Operations | Scalability | Docs | Tests | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| QRMenu | 7 | 4 | **2** | 4 | 6 | 1 | 1 | 6 | 5 | 6 | 0 | **0** |
| AtlasQR | 6 | 6 | 7 | 7 | 5 | 3 | 4 | 1 | 7 | 8 | 4 | 9 |
| Thaliq | 6 | 7 | 5 | 6 | 5 | 3 | 3 | 6 | 5 | 6 | 0 | **0** |
| Satisfecho POS | 8 | 6 | 7 | 5 | 6 | 3 | 3 | **10** | 7 | 9 | 7 | 2 |
| Elitale Restro | 3 | 4 | 6 | 8 | 5 | 6 | 5 | 8 | 6 | 6 | 7 | 2 |
| Smart Menu | **9** | 6 | **9** | 8 | 8 | 5 | 5 | 3 | 7 | 8 | **9** | **0** |
| Restaurant Mgmt System | 3 | 5 | 5 | 6 | 1 | 1 | 1 | 7 | 5 | 6 | 2 | 2 |
| Crust & Crave | 1 | 0 | 6 | 7 | **9** | 4 | 3 | 1 | 6 | 8 | 5 | 9 |
| Crispy | 0 | 0 | 0 | 0 | 3 | 3 | 0 | 0 | 0 | 4 | 0 | **0** |
| Pizzalio | 0 | 0 | 3 | 5 | 6 | 3 | 1 | 0 | 5 | 4 | 0 | **0** |
| Next.js SaaS Starter | 6 | 3 | 5 | 7 | 3 | 0 | 0 | 0 | 6 | 5 | 0 | **10** |
| Nexlabz Starter | 8 | **9** | 8 | 8 | 3 | 0 | 0 | 0 | 7 | 7 | 6 | **10** |
| Guifast MT Starter | 5 | 6 | 6 | 7 | 2 | 0 | 0 | 0 | 7 | 7 | 6 | **10** |

Licence scale: 10 = MIT with clean history; 9 = MIT but some asset provenance to check; 2 = copyleft
(AGPL) or unclear; 0 = no licence / proprietary (no rights granted).

## C. Evidence behind each score

**QRMenu.** SaaS 7: super-admin app, plan/subscription tables, provisioning edge function, Stripe.
Multi-tenant 4: RLS by owner, but single owner per restaurant, no branches, and an anon policy that
crosses tenants. Security 2: cross-tenant PII read + client-trusted Stripe amount + random 3-digit
order numbers. Code 4: 6,582-line page component, no types in most apps. UX 6: live tracking, waiter
call, polished screenshots, no customization, no Arabic. Burger/Coffee 1: no modifiers at all.
Ops 6: order inbox, tables, reservations, POS bridge, printing, staff app. Scalability 5: managed
services scale, but no server-side validation layer. Docs 6: detailed README, POS doc. Tests 0.
Licence 0: none.

**AtlasQR.** SaaS 6: plans/entitlements fail-closed, onboarding, RBAC, audit, outbox; billing and
domains provider-gated. Multi-tenant 6: application checks only; RLS inactive. Security 7: Argon2id,
hashed opaque sessions, CSRF, rate limits; minus RLS and outdated deps. Code 7: typed contracts, clean
modules; 3-day history. UX 5: good public catalog/PWA, no ordering. Burger 3 / Coffee 4: option groups
with min/max (display only), coffee demo items. Ops 1: no orders. Scalability 7: Fastify, Redis,
BullMQ worker, outbox. Docs 8: architecture, security, runbook, honest traceability. Tests 4: 8 files.
Licence 9: MIT; seed images likely AI-generated (provenance to confirm).

**Thaliq.** SaaS 6: plans, templates gating, platform admin. Multi-tenant 7: RLS on all 33 tables +
storage RLS. Security 5: server repricing (good) vs 4-digit PIN without rate limit and vulnerable Next.
Code 6: small, readable, typed. UX 5: functional QR flow, templates. Burger/Coffee 3: variants +
flat add-ons. Ops 6: KDS (polling), waiter/cashier flows, bills. Scalability 5: polling KDS. Docs 6:
README + PRD. Tests 0. Licence 0.

**Satisfecho.** SaaS 8: paywall, platform operator, groups, plans. Multi-tenant 6: app-level filters
across a 19k-line module. Security 7: rate limits, captcha, OTP recovery, table PIN limits. Code 5:
monolithic `main.py`. UX 6: functional menus/booking (Angular). Burger/Coffee 3: choice questions and
free-text modifiers only. Ops 10: POS, KDS stations/SLA, inventory, fiscal, reservations, delivery,
courier. Scalability 7: Redis, WS bridge, HAProxy. Docs 9: ~570 docs, changelog, roadmap. Tests 7: 140
files. Licence 2: AGPL.

**Elitale.** SaaS 3: single restaurant, no billing/super admin. Multi-tenant 4: repository scoping
only. Security 6: OTP/PIN/sessions; vulnerable Next and many high deps. Code 8: strict layering with
spec files. UX 5: guest self-ordering with OTP. Burger 6 / Coffee 5: real modifier groups with
min/max/required and price deltas; no visuals. Ops 8: POS, KDS, inventory with recipes, GST billing.
Scalability 6. Docs 6. Tests 7: 94 files. Licence 2: AGPL.

**Smart Menu.** SaaS 9: plans with API-level limits, local payment approval flow, admin with
permissions, audit, cron expiry. Multi-tenant 6: memberships, app-level. Security 9: CSP nonces,
double CSRF, DB rate limiting, hardened sessions. Code 8: large but disciplined, knip, CI. UX 8:
Arabic-first, RTL, featured showcase, search. Burger 5 / Coffee 5: modifier groups + templates, no
visuals. Ops 3: WhatsApp ordering, no KDS/tables. Scalability 7. Docs 8. Tests 9: 236 files. Licence 0.

**Restaurant Mgmt System.** SaaS 3: tenancy without plans or admin. Multi-tenant 5: global scope only
when authenticated. Security 5: throttles, tokens; minimal tests. Code 6: service/repository layering.
UX 1: API only. Burger/Coffee 1. Ops 7: kitchen states, delivery, invoices, atomic recipe deduction with
cost snapshot, food-cost analytics. Scalability 5. Docs 6. Tests 2. Licence 2: unclear.

**Crust & Crave.** SaaS 1 / Multi-tenant 0: single fictional brand. Security 6: no backend attack
surface. Code 7: typed, organised, e2e in CI. UX 9: cinematic, bilingual, RTL, SEO done right.
Burger 4: option groups and pricing are good; burger visual is five booleans. Coffee 3: basic drink
options, no drink visual. Ops 1. Scalability 6: static-friendly. Docs 8. Tests 5: e2e only. Licence 9:
MIT (confirm illustrations are original — they are hand-coded SVG in the repo).

**Crispy.** Everything 0 except UX 3 / Burger 3 (concept described in README, not verifiable) and
Docs 4 (README only). Licence 0.

**Pizzalio.** UX 6: playful drag-and-drop with motion tokens. Burger 3: layer vs scatter concept.
Code 5: tidy vanilla JS + tokens. Security 3: static, nothing to protect. Licence 0.

**Next.js SaaS Starter.** SaaS 6: auth, teams, Stripe checkout/portal/webhook, activity log.
Multi-tenant 3: team rows only. Security 5: bcrypt + JWT cookie; no rate limiting; canary Next with
high advisories. Code 7. Scalability 6. Docs 5. Tests 0. Licence 10.

**Nexlabz.** SaaS 8: orgs, roles, invitations, Polar billing, plan limits, usage, health endpoint.
Multi-tenant 9: FORCE RLS + restricted role + transaction-local tenant + isolation tests. Security 8.
Code 8. Scalability 7. Docs 7. Tests 6: 10 files on the critical paths. Licence 10.

**Guifast.** SaaS 5: tenants, RBAC, invitations, audit; no billing. Multi-tenant 6: app-level with
tests. Security 6: helmet, CSRF, rate limits; many outdated deps. Code 7. Scalability 7: separate API.
Docs 7: SECURITY/CONTRIBUTING/docs. Tests 6. Licence 10.

## D. Reading the scores

- **No repository is a ready foundation for a burger & barista SaaS.** The repos split into three
  groups: SaaS infrastructure (Nexlabz, Guifast, Next.js SaaS Starter, AtlasQR), restaurant operations
  (Satisfecho, Elitale, Thaliq, QRMenu, RMS) and customer experience (Crust & Crave, Crispy, Pizzalio,
  Smart Menu's storefront).
- **The strongest operations code is copyleft or unlicensed**, and the strongest Arabic SaaS is
  proprietary. Legally reusable code (MIT) is concentrated in infrastructure (Nexlabz, Guifast,
  Next.js SaaS Starter, AtlasQR) and storefront presentation (Crust & Crave).
- **Customization depth is the gap everywhere.** The best repos stop at modifier groups with
  min/max and price deltas. Nobody has a data-driven visual burger stack or a drink builder.

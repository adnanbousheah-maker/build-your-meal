# Report 05 — UI/UX & Design Research

Direction: **playful ordering (Foomy) + cinematic presentation (Crust & Crave) + layered premium
food (Crispy) + refined specialty-coffee feel**, without hurting speed or conversion.

> Foomy was named as a reference but no source was provided; it was not inspected. Statements about
> "Foomy-style" below describe the playful, game-like ordering the brief asks for, not Foomy's code.

## 1. What the audited projects teach

| Project | Lesson to adopt | Lesson to avoid |
|---|---|---|
| Crust & Crave | `/ar` + `/en` routes with hreflang and per-locale canonicals; `<html dir>` per locale; option groups with included defaults; strong typography and scroll storytelling on the home page | Desktop-only flourishes (custom cursor, magnetic buttons) on mobile ordering screens; burger visual hard-coded to 5 booleans |
| Crispy (README) | Per-ingredient physics (heavy patty, soft cheese, fluid sauce); skippable intro that plays once; `prefers-reduced-motion` skips it | 3D turntable on the ordering path (cost on mid-range phones) |
| Pizzalio | Drag-and-drop as delight; motion and spacing tokens in CSS | Floats for money; pork items in data |
| Smart Menu | Arabic-first copywriting, RTL from the first frame (including native app), honest product claims, featured items showcase, fast search | WhatsApp as the only order channel (no kitchen loop) |
| Thaliq | Menu templates that change presentation only; brand colour through one CSS variable; staff PIN pad; order status stepper | Polling-only kitchen |
| QRMenu | Live order tracking with prep timer; "call waiter"; tablet layouts for staff | Giant single-file pages; no Arabic |
| Satisfecho | KDS with large cards, stations, sound, SLA colouring; table PIN to stop prank orders | Dense admin UI for small cafés |
| AtlasQR | Honest offline state, PWA caching, item detail with variants, favourites/share | — |

## 2. Customer journeys

**A. Dine-in by QR (primary):** scan table QR → menu opens in the guest's language (browser
language, switchable) → "most ordered" presets and builders → build or pick → cart with upsell at the
right moment → confirm table (optional table PIN) → pay at counter / CliQ / card → live status
(received → preparing → ready) → rate.

**B. Takeaway / pickup:** shop link (Instagram bio, Google Maps) → menu → builder → choose pickup time
→ name + phone (OTP only if fraud requires it) → pay → status → "ready" notification.

**C. Delivery (later):** same as B + address and fee; delivery is not phase 1 (see Report 09).

**D. Staff:** device-registered tablet → PIN → role home (cashier queue, kitchen/barista board,
waiter calls). **Owner:** phone/web admin → dashboard → menu editor → branding → staff → reports.

## 3. Burger builder — interaction model

Proven in our demo design (`design/Builder.dc.html`) and supported by the engine:

- **Stage on top (~45 % height):** the burger is drawn from the asset pack; each layer lands with
  its own physics (drop + squash for patties, melt for cheese, draw for sauce, wiggle for veg, slam +
  crumbs for the top bun). A height meter and a fun title ("Cheese Monster") reward exploration.
- **Steps as tabs:** bun → protein (single/double/triple + doneness) → cheese → veg → sauces → extras
  → meal. In RTL the steps run right-to-left and "next" points left.
- **Option grid:** large tiles with the ingredient image (rendered from the same layer art), name and
  price delta; selected state is obvious; disabled with reason when a rule blocks it.
- **Exploded view toggle:** separates layers vertically with labels — makes "what am I ordering"
  unmistakable and doubles as an accessibility fallback (list view).
- **Edit on the stage:** long-press a layer to remove; drag to reorder (customer mode only).
- **Bottom bar (sticky):** live price with a counting animation + "next" / "add to cart".
- **Upsells at natural moments:** after protein ("make it a double for 1.500?"), before checkout
  ("make it a meal and save 0.750"), near free delivery. One at a time, dismissible, never modal.
- **Presets and "Surprise me":** most-ordered burgers load instantly (no animation) so ordering can
  take 3 taps; the slot machine is entertainment, not a requirement.

## 4. Barista builder — interaction model

Coffee needs elegance more than slapstick. Recommended flow (engine-supported, see Report 08):

1. **Drink:** Espresso, Americano, Cappuccino, Latte, Flat White, Mocha, Matcha, Cold Brew,
   seasonal. Each shows the cup with its layers (espresso, milk, foam) in a cross-section.
2. **Size & vessel:** small/medium/large shown as three cups side by side; the selected cup grows.
   Vessel follows temperature (ceramic cup, paper cup, tall glass for iced).
3. **Temperature:** Hot ↔ Iced toggle swaps the vessel with a short morph and adds ice/steam.
4. **Milk:** full fat, skimmed, oat, almond, soy, lactose-free — liquid colour changes; price delta on
   alternatives; disabled for drinks without milk (Americano).
5. **Shots:** stepper 1–4; the espresso band thickens; decaf toggle.
6. **Sweetness & syrups:** sweetness slider (0–3) plus syrups with pump counts; syrups sink to the
   bottom in the visual.
7. **Foam & finish:** foam level (none/light/regular/extra), latte art, cocoa/cinnamon dust, whipped
   cream; ice level for iced drinks.
8. **Summary line** reads like a barista ticket: "Large iced oat latte · 3 shots · 1 vanilla · light
   ice" — the same text prints on the KDS ticket.

Motion: liquid pours with a wave, ice drops with a splash, steam for hot drinks, foam swirls. Keep it
calm: 400–900 ms, no bounce on liquids.

## 5. Motion system

- **Transform/opacity only**, 60 fps target on mid-range Android; no animating layout properties.
- **Durations:** fast 180 ms (UI), medium 420 ms (layers), slow 900 ms (pours, hero moments).
- **Reduced motion and fast mode:** respect `prefers-reduced-motion`; a visible "fast mode" toggle
  for regulars and staff.
- **Budget:** at most one hero animation on screen; idle loops pause when off-screen.
- **Tools:** CSS keyframes (our `animations/` library, 35 effects already built) + Motion (MIT) where
  orchestration is needed; Lottie/Rive (MIT runtimes) for illustrative micro-animations; 3D (Spline,
  Three.js) only on the marketing site.

## 6. Arabic-first and RTL

- Arabic is the default; English is a switch everywhere; the choice persists.
- Logical properties only (`ms-`, `pe-`, `start`, `end`); mirror directional icons; numbers in
  Arabic-Indic digits for Arabic UI (`ar-JO-u-nu-arab`), with the currency after the amount
  ("٣٫٨٠٠ د.أ").
- Typography: **IBM Plex Sans Arabic** (OFL) or another Arabic-first family with good Latin; minimum
  16 px inputs (no iOS zoom); generous line-height for Arabic (1.5–1.7).
- Copy: Levantine/Jordanian tone for consumer screens ("ابنِ برغرك طبقة طبقة"), Modern Standard
  Arabic for legal/receipts. Every string lives in message files; data text (menu names) has `ar` and
  `en` fields side by side in the editor.
- SEO: `/ar` and `/en` URLs with hreflang (Crust & Crave pattern) for tenant storefronts.

## 7. Performance budgets (conversion protection)

| Metric | Budget (mobile, 4G) |
|---|---|
| LCP on menu and builder | < 2.5 s |
| JS on builder route | ≤ 180 KB gzipped |
| Interaction to next paint | < 200 ms |
| Layer image | WebP/SVG ≤ 40 KB each; next step preloaded |
| Lighthouse mobile performance | ≥ 90 on builder |

## 8. Accessibility & usability

44 px targets, visible focus, colour contrast ≥ 4.5:1 for text (our theme engine already darkens
light brand colours), list view alternative to the stage, screen-reader labels for every layer,
haptic/sound feedback optional, no information conveyed by motion alone.

## 9. Restaurant-facing UX

- **Admin:** dashboard first ("what happened today"), then menu editor with side-by-side Arabic and
  English fields, live preview on the real stage, modifier groups as reusable templates (Smart Menu's
  ModifierTemplate idea), "86" toggles reachable in one tap.
- **KDS / barista board:** three columns (new / in progress / ready), large type, colour by age
  (SLA), per-station filtering (grill, fryer, espresso bar, cold bar), bump on tap, sound on new
  ticket, works offline and catches up on reconnect.
- **Cashier:** queue of unpaid orders, mark paid (cash/CliQ/card), print/send receipt.

## 10. Recommended component sources

| Use | Source | Licence |
|---|---|---|
| Base components (buttons, sheets, dialogs, forms, tables) | **shadcn/ui** on Radix/Base UI | MIT |
| Marketing effects (hero, bento, marquee) | **Magic UI** free components; **Aceternity UI** free components | MIT / Aceternity licence (commercial OK, no redistribution) |
| Community components | **21st.dev** | Per component — check each |
| Icons | Lucide | ISC |
| Motion | Motion (Framer Motion) + our CSS library | MIT |
| Micro-animations | LottieFiles free (Lottie Simple License), Rive community (CC BY 4.0 + credit) | see Report 03 |
| Charts (admin) | Recharts or plain SVG | MIT |

Avoid adopting a heavy UI kit for the customer app; the builder screens are custom by nature.

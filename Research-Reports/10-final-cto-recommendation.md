# Report 10 — Final CTO Recommendation

## The short answer

**None of the 13 repositories should become our product.** The restaurant repositories that have
the features we need are either unlicensed, copyleft (AGPL), proprietary, or insecure; the legally
reusable ones (MIT) are infrastructure starters or front-end showcases. The right foundation is:

1. **Nexlabz Starter (MIT)** for the SaaS infrastructure — auth, organizations, roles, invitations,
   **database-enforced tenant isolation with tests**, plan limits and billing hooks.
2. **Our own engine and design system from this repository** for the product core — the
   customization engine (stacked burgers, filled drinks, integer pricing, safe rules, training
   scorer), the 35-animation motion library, the asset-pack contract and the brand/RTL theming.
3. **Selected MIT pieces** from AtlasQR (session/CSRF hardening, entitlements, outbox, QR resolver)
   and Crust & Crave (bilingual routing/SEO, option-group pricing ideas, storefront motion).

Everything operational (orders, kitchen/barista display, payments, staff, reports, training) is
**built by us**, informed by the reference repositories' *ideas* through a clean-room process.

## 1. Foundation, references and reuse

| Role | Repository | Decision |
|---|---|---|
| **Foundation (infrastructure)** | Nexlabz Starter | Start from it or port `withTenant()`, FORCE-RLS migrations, isolation tests, Better Auth org setup, plan limits, env validation. Upgrade deps (cross-spawn) first. Billing adapter (Polar) kept only if available to us. |
| **Foundation (product core)** | This repository (`src/engine`, `animations/`, `assets/` contract) | Extract into `packages/engine`, generalise per Report 08. |
| Reusable modules (MIT, keep notices) | AtlasQR | Session + CSRF design, entitlements fail-closed, audit/outbox, QR re-pointable tokens, domains model. Upgrade Next/Fastify first. |
| Reusable modules (MIT) | Crust & Crave | `/ar`–`/en` routing with hreflang/canonical/sitemap; included-defaults pricing idea; selected motion components. |
| Pattern reference (MIT) | Next.js SaaS Starter, Guifast | Subscription webhook lifecycle, activity log; API-layer RBAC/audit. |
| **Reference only — operations** | Satisfecho (AGPL), Thaliq (none), Elitale (AGPL), Restaurant Mgmt System (unclear), QRMenu (none) | Learn flows: KDS stations/SLA, table sessions + bills, staff PIN, recipe depletion + cost snapshot, super-admin provisioning. Clean-room only. |
| **Reference only — experience** | Smart Menu (proprietary), Crispy (no code), Pizzalio (none) | Arabic SaaS UX and hardening; per-ingredient motion concept; drag-and-drop delight. |
| **Do not use** | QRMenu security model, any code/asset without a licence | — |

## 2. What to build from scratch

- Customization Engine v2 + renderers (stack, fill; radial later) — Report 08.
- Burger builder and **barista builder** UIs (nobody has a drink builder).
- Order pipeline with server re-pricing, idempotency, menu versions.
- Kitchen & barista display with stations and realtime.
- Staff device + PIN model with lockout; cashier queue.
- Payments adapters for Jordan (cash, CliQ/bank transfer first; card gateway after verification).
- Admin menu editor (bilingual, templates, live preview), super admin, reports.
- Staff training mode (port from the demo — a genuine differentiator: no audited project has it).

## 3. Assets worth using

| Asset | Decision |
|---|---|
| `animations/` library (35 effects) | ✅ Use in production (port to the new app) |
| `design/` artboards (11 screens) | ✅ Reference designs |
| `flat-warm` pack (99 SVG) | ✅ Demo/test pack; not the production look |
| AtlasQR café photos (MIT) | ⚠️ Temporary barista storefront imagery after provenance check |
| Pexels / Unsplash | ✅ Marketing and generic imagery (no endorsement, no logos, no "library" redistribution) |
| LottieFiles free / Rive community | ✅ Micro-animations with an asset register (Rive needs credit) |
| Sketchfab | ⚠️ Standard/CC0 only, marketing only |
| Everything inside QRMenu, Thaliq, Smart Menu, Satisfecho, Elitale, Pizzalio | ❌ |
| **To commission** | Real burger layer pack (AI fixed-prompt or studio shoot), barista pack (cup sizes, milk alternatives, drink presets), sides/desserts |

## 4. Technology selection

| Layer | Choice |
|---|---|
| App | Next.js **≥ 16.4.6** (App Router), React 19, TypeScript strict, Tailwind 4 (logical properties) |
| Data | PostgreSQL via **Drizzle**; FORCE RLS + restricted role; Supabase or Neon as host, **server-side access only** |
| Auth | **Better Auth** (organizations, roles, invitations); device-bound staff PINs |
| Realtime | Supabase Realtime Broadcast (or Ably) for `kds:{branch}` only |
| Jobs | Postgres-backed queue + Vercel Cron; Redis/Upstash only when needed |
| Storage | Cloudflare R2 or Supabase Storage + image CDN, tenant-prefixed keys |
| Hosting | Vercel (wildcard + custom domains, WAF) |
| Mobile | PWA first; Expo staff app later |
| Quality | Vitest (engine ≥ 90 %), Playwright ar/en @390 px, isolation tests, k6, Sentry |

> **Note for approval:** `CLAUDE.md` lists Supabase (including Supabase Auth) and next-intl as the
> stack "not to swap without asking". This recommendation keeps Supabase as an acceptable Postgres +
> Realtime + Storage host but prefers **Better Auth + Drizzle + server-only access** for auth and data,
> because of what the audit showed (QRMenu's anon-key leak; Nexlabz's provable isolation). This needs
> the owner's explicit approval before implementation.

## 5. What to build first

1. Finish the pitch demo (phases 3–8) and meet the restaurant owner.
2. Phase 1 foundation (tenancy proven by tests).
3. Phase 2 engine v2 + admin menu editor.
4. Phase 3 ordering MVP (QR dine-in + pickup, cash/CliQ).
5. Phase 4 kitchen & barista display → **pilot with 1–3 restaurants**.

## 6. What not to build yet

Delivery dispatch and aggregators, POS hardware/fiscal devices, a native customer app, 3D on
ordering screens, microservices/Kubernetes/Redis clusters, pizza renderer, AI recommendations,
franchise consolidation. (Details and reasons: Report 09.)

## 7. Decisions needed from the owner

1. Approve the stack deviation in §4 (Better Auth + Drizzle, server-only data access).
2. Confirm the first market (Jordan) and allow verification calls with payment providers.
3. Choose the burger art direction: AI-generated consistent pack vs. a one-day photo shoot.
4. Decide whether to contact the Satisfecho or Smart Menu authors about commercial licences
   (optional — not required by this plan).

---

## ملخّص بالعربي

**الخلاصة:** ولا مستودع من الـ ١٣ بيصلح يكون أساس المنتج كما هو.

- **المستودعات اللي فيها كل ميزات المطاعم ممنوع استعمالها أو خطيرة:**
  - Satisfecho و Elitale: رخصة AGPL، يعني لازم ننشر كودنا كامل لو استعملناها.
  - QRMenu و Thaliq و Crispy و Pizzalio: بدون رخصة، يعني ممنوع النسخ.
  - Smart Menu: رخصة مملوكة بتمنع أي استعمال.
  - QRMenu فيها كمان ثغرة خطيرة: أي حدا بدون تسجيل دخول بيقدر يقرأ طلبات كل المطاعم مع أسماء وأرقام وعناوين الزبائن.
- **المستودعات المسموح استعمالها (رخصة MIT)** هي أدوات بنية تحتية أو واجهات عرض، مش نظام مطعم كامل.

**التوصية:** نبني منتجنا الخاص على أساسين:
١. **Nexlabz** (رخصة MIT) للبنية التحتية:
   - تسجيل الدخول، المطاعم كحسابات منفصلة، والصلاحيات.
   - عزل بيانات كل مطعم على مستوى قاعدة البيانات نفسها، مع اختبارات بتثبت إنه مطعم ما بيشوف بيانات مطعم تاني.
   - حدود الباقات.
٢. **المحرّك اللي بنيناه بالديمو:** بناء البرغر طبقات، تعبئة المشروب، الأسعار، العروض، تقييم التدريب، ومكتبة الحركات.
   هاد بالضبط اللي ناقص بكل المستودعات: ولا واحد فيها عنده بانٍ مرئي حقيقي للبرغر، ولا أي بانٍ للمشروبات.

**بنستفيد كمان (بدون نسخ) من أفكار:**
- Satisfecho و Thaliq: شاشة المطبخ، الطاولات، والفواتير.
- Smart Menu: تجربة عربية ممتازة وحماية قوية.
- Crust & Crave (MIT، فينا ننسخ منه): العرض السينمائي وروابط عربي/إنجليزي لمحركات البحث.

**الأولويات:**
١. نكمّل الديمو ونعرضه على صاحب المطعم.
٢. الأساس، مع اختبارات عزل البيانات.
٣. محرّك التخصيص الموحّد للبرغر والقهوة والمشروبات.
٤. الطلب عبر QR الطاولة والاستلام، والدفع نقداً أو CliQ.
٥. شاشة المطبخ والباريستا، ثم تجربة مع ١–٣ مطاعم.

**مش هلّق:** التوصيل، وأجهزة الكاشير، وتطبيق زبائن أصلي على الجوال، والـ 3D بشاشات الطلب، والبيتزا.

**قرارات بتحتاج موافقتك:**
- اعتماد Better Auth و Drizzle مع وصول للبيانات من السيرفر فقط. هاد تعديل على التقنيات المكتوبة بملف CLAUDE.md.
- الأردن كسوق أول، مع التحقق من بوابات الدفع المتاحة فعلاً.
- أسلوب صور البرغر: توليد بالذكاء الاصطناعي، أو جلسة تصوير.

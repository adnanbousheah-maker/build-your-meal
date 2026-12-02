# Report 03 — License & Commercial Reuse

> This is an engineering assessment, not legal advice. Before shipping a commercial product, have a
> lawyer confirm the decisions marked ⚖️.

## 1. The four licence situations we found

| Situation | Repositories | What it means for a closed commercial SaaS |
|---|---|---|
| **Permissive (MIT)** | AtlasQR, Crust & Crave, Next.js SaaS Starter, Nexlabz Starter, Guifast MT Starter | Code may be copied, modified and sold. **Keep the copyright and licence notice** in our source (and ship a third-party notices file). No source disclosure. |
| **Strong copyleft (AGPL-3.0)** | Satisfecho POS, Elitale Restro | If we modify AGPL code and let users interact with it over a network, we must offer **our complete corresponding source** to those users under AGPL. Mixing AGPL code into our platform would make the platform AGPL. Not acceptable for a closed SaaS unless we (a) accept open-sourcing, or (b) buy a commercial licence from the copyright holder. ⚖️ |
| **No licence at all** | QRMenu, Thaliq, Crispy, Pizzalio, (Restaurant Mgmt System — unclear) | Public visibility is **not** permission. Default copyright applies: no right to copy, modify or distribute code, text or images. Reference only. |
| **Explicitly proprietary** | Smart Menu | The licence forbids use, copying, deployment and derivative works, and says cloning grants no rights. Reference only; contact the author for any reuse. |

**Restaurant Management System:** `composer.json` still carries the Laravel skeleton's metadata
(`"name": "laravel/laravel", "license": "MIT"`) and there is no LICENSE file. That field was inherited,
not chosen. Treat as **unlicensed** until the devnova team confirms in writing. ⚖️

## 2. Repository-by-repository reuse decision

| Repository | Reuse code? | Reuse assets? | Attribution | Source disclosure | Permission needed |
|---|---|---|---|---|---|
| QRMenu | ❌ | ❌ | — | — | Yes, for anything |
| AtlasQR | ✅ (patterns, modules) | ⚠️ seed images: MIT-covered by repo licence, but likely AI-generated; confirm provenance before production use | Keep MIT notice | No | No |
| Thaliq | ❌ | — | — | — | Yes |
| Satisfecho POS | ❌ for closed product | ❌ (tenant sites/product photos are third-party) | AGPL notices | **Yes** if reused | Commercial licence from Amvara Consulting to avoid AGPL |
| Elitale Restro | ❌ for closed product | ❌ (screenshots) | AGPL notices | **Yes** if reused | Commercial licence from author |
| Smart Menu | ❌ | ❌ | — | — | Yes (explicitly prohibited) |
| Restaurant Mgmt System | ❌ until confirmed | — | — | — | Confirmation of licence |
| Crust & Crave | ✅ (option-group pricing, i18n routing, SVG art, motion components) | ✅ hand-coded SVG art is in-repo code under MIT; screenshots are not useful | Keep MIT notice | No | No |
| Crispy | ❌ (and no code exists) | ❌ | — | — | Yes |
| Pizzalio | ❌ | ❌ (people photos, licence unknown) | — | — | Yes |
| Next.js SaaS Starter | ✅ | — | Keep MIT notice (© Vercel) | No | No |
| Nexlabz Starter | ✅ | — | Keep MIT notice | No | No |
| Guifast MT Starter | ✅ | — | Keep MIT notice | No | No |

## 3. What we may still take from non-reusable repositories

Copyright protects **expression** (code, text, images, specific UI artwork), not **ideas, features,
workflows or facts**. From QRMenu, Thaliq, Satisfecho, Elitale, Smart Menu and Crispy we may learn:
which features exist, how a flow is organised (for example super admin → provision restaurant →
owner onboarding), which states an order goes through, which problems they solved. We must not copy
their code, SQL, copy text, screenshots or images.

**Clean-room rule for AGPL/unlicensed references (recommended):** one person writes a short functional
spec from the README/behaviour (no code excerpts); the implementer builds from the spec without
opening the reference source. Keep the spec in our repo as evidence of independent creation. ⚖️

## 4. External asset and UI sources (licence pages read on 2 December 2026)

| Source | Licence | Commercial use | Attribution | Key restrictions for us | Verdict |
|---|---|---|---|---|---|
| **Pexels** (photos/video) | Pexels License | ✅ free | Not required | No selling unaltered copies; no implied endorsement by people/brands; no redistribution on stock/wallpaper platforms; not as part of a trademark/business name | ✅ Usable for marketing and menu imagery. **Do not** bundle Pexels images as a "stock library" offered to all tenants (looks like redistribution). Never use in logos. |
| **Unsplash** | Unsplash License | ✅ free | Not required (appreciated) | No selling without significant modification; **no compiling images to replicate a similar or competing service** | ✅ Usable per tenant/marketing. ❌ Do not build an in-app "image library" from Unsplash content. |
| **LottieFiles** (free animations) | Lottie Simple License | ✅ including commercial | Optional | No compiling files to build a competing service; distribution must keep the same terms; premium/marketplace items may differ | ✅ Usable for UI micro-animations; record each file's URL and creator. |
| **Rive** community/marketplace files | **CC BY 4.0** (per Rive docs and terms) | ✅ | **Required** | Credit the creator | ✅ with credits page. Runtime `rive-react` is MIT. |
| **Spline** | Plan-based terms | Pricing page: free web exports carry the Spline logo; Hobby (~$12–15/seat/mo) removes it; Pro adds iOS/Android exports | — | Commercial terms not on the pricing page (terms page not read) | ⚠️ Marketing only, paid plan, keep 3D off the ordering path. |
| **Sketchfab** | Per model: Standard, CC0, CC BY, CC BY-SA, CC BY-ND, **CC BY-NC** | Standard / CC0 / CC BY: ✅; **NC: ❌** | CC BY: required (author + Sketchfab), licence must travel with the asset | ND forbids modification; SA forces share-alike | ⚠️ Use only Standard or CC0 (or CC BY with a credits screen). Reject NC/ND/SA. |
| **shadcn/ui** | MIT | ✅ | Keep notice | — | ✅ Base component system. |
| **Magic UI** | MIT (repo) | ✅ | Keep notice | Pro terms not read | ✅ for free components. |
| **Aceternity UI** | Own licence | ✅ free components "for personal and commercial projects"; unlimited end products incl. client work | — | No reselling/redistributing source; no templates/libraries for sale. All-Access: $169 (1 yr) / $199 lifetime / $1,590 team (sale prices seen) | ✅ marketing site; ⚠️ do not expose components as a tenant "theme marketplace". |
| **21st.dev** | Per component, chosen by author; marketplace terms | Depends on each component | Depends | Some components say "unknown"; no redistribution of marketplace content without authorization; demos/previews belong to 21st | ⚠️ Check every component's licence field; skip "unknown". |
| **Figma Community** | Community Free Resource License | Use "solely in connection with your authorized use of the Figma Platform"; no derivative works; keep notices | — | Very restrictive for shipping artwork | ⚠️ Inspiration only; do not lift community artwork into the product without the creator's explicit licence. |

Runtime libraries verified from their repositories: **Motion** (MIT), **rive-react** (MIT),
**dotlottie-web** (MIT).

## 5. Our own repository (for completeness)

| Item | Status |
|---|---|
| `assets/packs/flat-warm` (99 SVG) | Manifest states "Original work, owned by the project. Free to use and modify." Test pack by design. |
| `animations/`, `design/`, `data/seed` | Project-owned. |
| IBM Plex Sans Arabic | SIL Open Font License 1.1 (verified in the installed package) — commercial use allowed; cannot sell the font by itself. |
| npm dependencies used by the demo | next, react, tailwindcss, zustand, zod, uqr: MIT; lucide-react: ISC; idb-keyval: Apache-2.0. All permissive. |

## 6. Rules to adopt now

1. **`THIRD_PARTY_NOTICES.md`** in the platform repo listing every copied file, its source URL,
   licence and copyright line. CI check: no file copied without an entry.
2. **Asset register** (one row per image/animation/model): source URL, creator, licence, date,
   where used, attribution needed. Reject anything without a licence.
3. **No AGPL or unlicensed code in the platform repo.** Dependency licence check in CI
   (deny AGPL/GPL/SSPL/unknown for production dependencies).
4. **Photos of real people** (Pexels/Unsplash) only where the context is positive and neutral; never
   imply endorsement.
5. **AI-generated assets:** keep the prompt, model and date; confirm the model's terms allow
   commercial use; avoid generating lookalikes of real brands or real restaurants.
6. **Tenant uploads:** restaurant owners confirm they own the rights to images they upload (terms of
   service clause), with a takedown process. ⚖️

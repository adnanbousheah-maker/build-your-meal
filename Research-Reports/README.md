# Research Reports — Multi-Tenant Restaurant SaaS (Burger & Barista first)

**Status:** research and evaluation only. Nothing was built, merged, deleted or modified in any
audited repository. The demo app in this repository is untouched by this work (reports live on
the `research/saas-audit` branch).

**Date of research:** 2 December 2026. All findings reflect the repositories and web pages as
they were on that date.

## Reports

| # | Report | What it answers |
|---|---|---|
| 01 | [Repository Audit](01-repository-audit.md) | What each of the 13 repositories really contains (code-verified) |
| 02 | [Feature Comparison & Scores](02-feature-comparison.md) | Feature matrix with verification status + 0–10 scores with evidence |
| 03 | [License & Commercial Reuse](03-license-commercial-reuse.md) | What can legally be reused, with attribution, with source disclosure, or not at all |
| 04 | [Technical Architecture](04-technical-architecture.md) | Recommended SaaS architecture and stack (compared, not assumed) |
| 05 | [UI/UX & Design Research](05-ui-ux-design-research.md) | Journeys, interaction models for burger and coffee builders, components |
| 06 | [Asset Catalog](06-asset-catalog.md) | Every provided asset, repo media, gaps, and external source licences |
| 07 | [Security Audit](07-security-audit.md) | Critical risks found in the repos and the mitigations our platform needs |
| 08 | [Product Customization Engine](08-product-customization-engine.md) | Universal engine design for burgers, coffee and beverages |
| 09 | [Development Roadmap](09-development-roadmap.md) | Prioritised implementation plan |
| 10 | [Final CTO Recommendation](10-final-cto-recommendation.md) | The decision, in English and Arabic |

Supporting files: [`assets/asset-inventory.csv`](assets/asset-inventory.csv) (one row per provided
asset) and [`assets/asset-contact-sheet.png`](assets/asset-contact-sheet.png) (labelled preview of
all 99 pack images).

## Method

1. **Clone, don't trust the README.** All 13 repositories were shallow-cloned (`--depth 50`) into a
   scratch directory, read-only. No install scripts or project code were executed.
2. **Code inspection.** For each repository: licence files and package metadata, git history, file
   tree, database schema and migrations, auth and session code, tenant-scoping code and RLS
   policies, realtime code, i18n/RTL, tests, CI, Docker/deploy files.
3. **Uniform static scan** across all repositories (frameworks, ORMs, auth libraries, realtime,
   RLS statements, rate limiting, CSRF, risky patterns) to make the comparison consistent, followed
   by targeted manual verification of every claim used in a score.
4. **Dependency audit** with `npm audit --package-lock-only` / `pnpm audit` against each lockfile
   (no code executed). Python/PHP projects were not dependency-audited (stated where relevant).
5. **External sources.** Licence pages for Pexels, Unsplash, LottieFiles, Sketchfab, Rive, Spline,
   Aceternity UI, Figma Community and 21st.dev were read from the official pages (via a keyless
   page-extraction service, because this research environment blocks those hosts directly);
   shadcn/ui, Magic UI, Rive React, dotLottie and Motion licences were read from their GitHub
   repositories.

## Evidence conventions

- **Verified** = seen in source code, schema or migrations.
- **README claim** = stated by the project but not verified in code (always labelled).
- **Assumption** = our judgement; always labelled as such.
- Real secrets were never collected. Personal data published in third-party READMEs (demo phone
  numbers, payment IDs, emails) is deliberately not repeated in these reports.

## Limits of this research

- Live demos were not exercised (no logins, no orders placed). Behaviour was judged from code.
- "Foomy" was named as a design reference but no repository or URL was provided; it was not
  inspected and is not scored.
- Asset research covers the assets in this repository (`assets/`, `design/`, `animations/`) and the
  media inside the 13 repositories. No other "Assets" directory was provided. External libraries
  (Pexels, Unsplash, LottieFiles, Rive, Spline, Sketchfab, UI kits) were evaluated by licence and
  suitability; no files were downloaded from them.
- Payment-provider availability in Jordan was **not** verified and is not assumed anywhere.

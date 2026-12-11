---
name: visual-check
description: Use before saying a UI or 3D change is done. Explains how to see the change at phone size, including the 3D burger, and what to look for.
---

# Visual check (phone size)

1. `pnpm lint && pnpm typecheck && pnpm test && pnpm build` must pass.
2. Push the branch; Vercel builds a preview for every branch. Find it with the
   Vercel tools (project `build-your-meal`, filter by branch). Previews are
   protected: make a share link with `get_access_to_vercel_url`.
3. Open it at 390×844 and check, in Arabic and in English:
   - `/` landing hero burger is centred and not clipped.
   - `/order/build`: the intro shows on the first visit; pick a bun, a patty,
     cheese, a sauce; layers land in order; drag spins; long-press removes.
   - Step tabs: the current tab is fully visible; no truncated labels.
   - Option cards: the 3D thumbnail is centred, readable, not cut.
   - Nothing overlaps the burger (title badge, chips, tips).
4. Add `?debug3d` to see whether 3D is on. Add `?flat=1` to check the 2D fallback.
   Headless browsers often have no WebGL: then you are seeing the 2D fallback,
   which must still look right.
5. Note anything you could not check in your report.

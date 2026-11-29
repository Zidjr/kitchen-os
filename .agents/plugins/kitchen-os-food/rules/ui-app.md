---
trigger: glob
globs: "packages/ui-app/**"
description: "Semantic design tokens, component discipline, 10 falsifiable UI lint rules, Wake Lock UX, and anti-shaming rules for packages/ui-app."
---

# `packages/ui-app` Package Rules

- **Two-Stage UI Discipline & W3C DTCG 2025.10 Tokens:** Style components exclusively via semantic CSS custom properties generated from `design/tokens/base.tokens.json` + `design/kitchenos.resolver.json` (`Palette 1: Terracotta & Stoneware` + `Evening Stovetop Dark`). Follow `design/LAYOUT_SPECS.md` before authoring views.
  - **Why:** Keeps the Tactile Culinary Workbench cohesive across `390x844px` mobile thumb zones and `1280px` desktop grids (`ADR-003`).
- **One Component per Job & Import Boundary:** Reuse canonical primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`, `<Icon rtl>`). Import ONLY from `packages/food-core` and `packages/storage-local`. Ask first before adding any new primitive.
  - **Why:** Prevents duplicate visual variants and guarantees offline PWA portability.
- **10 Falsifiable Anti-Pattern Rules (CI & Review Gate):**
  1. **Ban Cold SaaS Chrome:** Reject `#FFFFFF` on `html/body` canvas, `#000000` in text/shadow tokens, and cold blues/slates (`#3B82F6`, `#F8FAFC`, `#64748B`, `#6366F1`); ban raw hex literals, magic pixels, and prose adjectives (`"sleek"`, `"modern"`, `"vibrant"`).
  2. **Ban Physical Horizontal CSS:** Use CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline`, `text-align: start/end`) outside explicit `dir="ltr"` timer/playback wrappers.
  3. **Ban Arabic Tracking & Synthetic Italics:** Never set `letter-spacing != 0`, `font-style: italic`, `text-transform: uppercase`, or `line-height: normal` on `:lang(ar)` or `[dir="rtl"]` (`1.3–1.4` headings, `1.7–1.8` body).
  4. **Ban Proportional Numerals on Readouts:** Ban `Tajawal`, `Readex Pro`, `Almarai`, and `El Messiri` on `.stat-num`, `.timer-display`, and `.price-egp`; format via `Intl.NumberFormat('ar-EG-u-nu-latn')` inside `<span dir="ltr" style="unicode-bidi: isolate">` (`ADR-004`).
  5. **Ban Unscrimmed Photo Text:** Confine photo pills to the bottom `26%` over Warm Espresso (`#1E1612`, `alpha >= 0.72`); never place body paragraphs or dish titles inside the photo scrim.
  6. **Ban Layout-Thrashing Button Animations:** Never transition `box-shadow`, `border-bottom-width`, `height`, or `margin-top` on `:hover/:active`; use GPU-composited `transform: translateY()` layered spans with `prefers-reduced-motion` fallbacks.
  7. **Ban Undersized Touch Targets & Drag-Only Controls:** Enforce `>= 48x48px` touch targets (`44px` min compact pills), `>= 8px` neighbor spacing, and single-tap equivalents for drag/swipe actions.
  8. **Ban Scroll-Back Ingredient Hunting:** Render inline scaled gram quantities inside every active Cook/Batch Mode step (or visible desktop side rail).
  9. **Ban Fragile PWA Media & Import Lifecycles:** Unlock `AudioContext` only inside a user gesture; reacquire `navigator.wakeLock` on `visibilitychange`; never hotlink `maxresdefault.jpg` without fallback; route `pdfjs-dist` `g_` keys to `page.commonObjs`.
  10. **Ban Punitive Gamification & Attention Hijacking:** Zero missed-day penalties, red shaming badges, HP loss, Health Scores, calorie diaries, gram pantries, autoplaying video, confetti, or audio cues `> 500ms` without a 1-tap mute toggle.

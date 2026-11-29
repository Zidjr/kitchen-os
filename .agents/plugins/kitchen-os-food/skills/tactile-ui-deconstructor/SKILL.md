---
name: tactile-ui-deconstructor
description: >-
  Two-Stage Visual-to-Code workflow for packages/ui-app establishing W3C 2025.10
  design/tokens.json and design/LAYOUT_SPECS.md before writing React code, then
  verifying with token linters and Playwright visual snapshots. Use for
  SLICE-07 through SLICE-15 UI tasks. Do NOT use when implementing pure domain
  math in packages/food-core, IndexedDB adapters, or recipe ingestion scripts.
---

# Tactile UI Deconstructor (Two-Stage Visual-to-Code)

Build **Kitchen OS (`packages/ui-app`)** around the **Tactile Culinary Workbench** (`docs/UX_GAME_BLUEPRINT.md`) with zero ad-hoc hex colors, pixel guessing, or generic SaaS dashboard bloat.

## Stage 1 — Reference Deconstruction, Tokens & Layout Geometry (Zero React Code Permitted)

Do NOT create `.tsx` component files until Stage 1 artifacts are written and reviewed:

1. **Inspect Visual References:** Read the relevant plates in `@design/references/` before authoring tokens or layouts:
   - `01-component-anatomy.png`: 4:3 dish card (title **below** photo, bottom 26% Warm Espresso scrim for time + <=3 gear icons, top-start Mastery Seal), 3-state Gear Sockets (`#2E6A4E` Herb Sage equipped border), 3-layer 3D Pushable CTA.
   - `02-aspect-and-scrim.png`: `4:3` frame (`268px` at `390px` mobile) + Warm Espresso (`#1E1612`, `alpha >= 0.72`) scrim contrast math.
   - `03-palettes-wcag.png`: Palette 1 (_Terracotta & Stoneware_) + _Evening Stovetop Dark_ (`#1C1714`) WCAG 2.2 AA/AAA targets.
   - `04-arabic-fonts-benchmark.png`: `Fraunces`/`El Messiri` display + `IBM Plex Sans`/`IBM Plex Sans Arabic` body, explicit `line-height`, `tnum` rules.
   - `05-springs-and-thumb-zones.png`: `stampUnlock` (`520ms`), `tactilePop` (`380ms`), `cozyDrawer` (`400ms` zero-bounce), `34ms` active detent, and `390x844px` thumb-zone bands (Hard `0–152px`, Stretch `152–557px`, Natural `557–844px`).
2. **Author `design/tokens/base.tokens.json` & `design/kitchenos.resolver.json` (W3C DTCG 2025.10):**
   - Split into **Primitive** and **Semantic** collections (`$value`/`$type`), supporting `theme` (`daylight`, `evening`) and `script` (`latin`, `arabic`) resolver modifiers, compiling to CSS custom properties.
3. **Author `packages/ui-app/design/LAYOUT_SPECS.md`:**
   - Specify explicit CSS Grid / Flexbox tracks, logical spacing (`margin-inline`, `padding-inline`), Arabic RTL (`dir="auto"`) flow, `390x844px` thumb-zone pixel bands, and `1280px` desktop grids.

## Stage 2 — Canonical Component Implementation & Visual Verification

1. **One Component per Job:** Reuse canonical primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`, `<Icon rtl>`). Ask first before introducing any new UI primitive (`AGENTS.md`).
2. **Enforce the 10 Lintable Anti-Patterns (`rules/ui-app.md`):**
   - Logical CSS properties only; isolated `Intl.NumberFormat('ar-EG-u-nu-latn')` numerals; GPU-composited `translateY()` 3D button press (`34ms`); `>= 48x48px` touch targets (`>= 8px` gap); inline scaled grams in Cook/Batch Mode; gesture-unlocked `<500ms` Web Audio; `visibilitychange` Wake Lock reacquisition.
3. **Static Token & Stylelint Gate:**
   - Run `pnpm -r lint` (including token linter + logical CSS / Arabic typography checks) and eliminate every warning.
4. **Visual Snapshot Gate (`390x844` + `1280x800`):**
   - In Playwright visual specs (`pnpm --filter ui-app test:visual <spec>`), wait for `await page.evaluate(() => document.fonts.ready)` and assert `expect(page).toHaveScreenshot({ animations: "disabled" })` across both `390x844` and `1280x800` (and RTL/dark modes where applicable).
5. **Fresh-Context Audit:** Submit tokens, `LAYOUT_SPECS.md`, component diff, and Playwright screenshot outputs to `spec-auditor` and obtain `AUDIT PASSED`.

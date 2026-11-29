# SPEC: SLICE-11 W3C DTCG 2025.10 Token Pipeline, RTL Typography, 3D Pushable CTA & 10-Rule Lint Gate

- **Status:** Draft
- **Target Packages:** `packages/ui-app`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-11"`
- **References:** `docs/UX_GAME_BLUEPRINT.md`, `design/references/01..05*.png`, `docs/DECISIONS.md` (`ADR-003`, `ADR-004`)

## 1. Outcome & Rationale

Establishes the **Tactile Culinary Workbench** design system foundation in `packages/ui-app`: a W3C DTCG 2025.10 token + resolver pipeline (`Palette 1: Terracotta & Stoneware` + `Evening Stovetop Dark`), self-hosted bilingual Arabic/English typography with isolated tabular numerals, GPU-composited 3-layer 3D pushable CTAs (`34ms` detent), cached `200x200` SVG paper grain, a gesture-unlocked `<500ms` Web Audio hook, an `<Icon rtl>` wrapper, and the 10-rule static lint gate.

## 2. Data Contracts & Files

- `packages/ui-app/design/tokens/base.tokens.json`: Primitive & semantic W3C 2025.10 tokens (`$value`, `$type`), including Palette 1 (`#F7F3EB` canvas, `#FFFDF8` surface, `#ECE4D6` inset, `#261E1A` ink, `#B84723` terracotta CTA, `#2E6A4E` herb sage, `#955D00` honey, `#8C2D46` berry), Evening Stovetop Dark (`#1C1714`), Warm Espresso scrim (`rgba(30,22,18,0.72..0.85)`), and 3 spring curves (`stampUnlock` `520ms`, `tactilePop` `380ms`, `cozyDrawer` `400ms` zero-bounce).
- `packages/ui-app/design/kitchenos.resolver.json`: DTCG Resolver defining `theme` (`daylight`, `evening`) and `script` (`latin`, `arabic`) modifiers, compiled to CSS custom properties (`design/tokens.css`).
- `packages/ui-app/design/LAYOUT_SPECS.md`: Encodes `390x844px` thumb-zone pixel bands (Hard `0–152px`, Stretch `152–557px`, Natural `557–844px`), `>=48x48px` touch targets (`>=8px` gap), and `1280px` desktop grids.
- **Typography & Numeral Helpers (`packages/ui-app/src/design/`):**
  - Self-hosted fonts: `Fraunces` (EN display), `El Messiri` (AR display), `IBM Plex Sans` (EN body/UI), `IBM Plex Sans Arabic` (AR body/UI).
  - `formatNumber(value, opts)` using `Intl.NumberFormat('ar-EG-u-nu-latn')` + `<NumericStat>` (`<span dir="ltr" style="unicode-bidi: isolate">`, `font-variant-numeric: tabular-nums`).
- **Tactile Primitives & Hooks:**
  - `Button` 3-layer 3D pushable structure (`.shadow`, `.edge`, `.front`) with `34ms` `transform: translateY()` detent and `@media (prefers-reduced-motion: reduce)` fallback.
  - Cached `200x200` SVG `feTurbulence` paper grain utility (`<=2%` opacity overlay).
  - `useTactileAudio()`: unlocks `AudioContext` strictly inside user gesture, caps synthesized cues `<500ms`, respects 1-tap mute state.
  - `<Icon name rtl="mirror" | "never" | "localise" />` on `24x24` grid with `1.75px` rounded strokes.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **DTCG 2025.10 Token Compilation & Theme/Script Resolution:**
   - **Given** `design/tokens/base.tokens.json` and `design/kitchenos.resolver.json`
   - **When** the token compiler runs
   - **Then** valid CSS custom properties are emitted for `(daylight | evening)` x `(latin | arabic)` with WCAG 2.2 AA contrast (`>=4.5:1` text, `>=3:1` UI borders) verified by an automated contrast check script.
2. **Bilingual Typography & Isolated Numerals:**
   - **Given** Arabic (`dir="rtl"`) and English (`dir="ltr"`) render modes
   - **When** `.stat-num`, `.timer-display`, or `.price-egp` values render
   - **Then** numerals format via `Intl.NumberFormat('ar-EG-u-nu-latn')` inside `<span dir="ltr" style="unicode-bidi: isolate">` with `tabular-nums`, explicit `line-height` (`1.3–1.4` headings, `1.7–1.8` AR body), and zero `Tajawal`/`Readex Pro`/`Almarai`/`El Messiri` on numeric classes.
3. **3D Pushable CTA & Reduced Motion:**
   - **Given** a primary 3D `Button` rendered in `packages/ui-app`
   - **When** pressed (`:active`) or rendered under `prefers-reduced-motion: reduce`
   - **Then** only GPU-composited `transform: translateY()` animates (`34ms` detent; zero `box-shadow`, `height`, or `margin-top` transitions), and reduced-motion disables bounce/oscillation cleanly.
4. **Gesture-Unlocked Audio & `<Icon rtl>`:**
   - **Given** `useTactileAudio()` and `<Icon>`
   - **When** triggered before a user gesture vs. inside a tap handler, and when `dir="rtl"` is active
   - **Then** `AudioContext` is never constructed outside a gesture, cues finish `<500ms`, mute suppresses playback, `rtl="mirror"` icons flip via `:dir(rtl)`, and `rtl="never"` cookware/timer icons stay unflipped.
5. **10-Rule Static Lint Gate:**
   - **Given** the 10 falsifiable rules in `.agents/plugins/kitchen-os-food/rules/ui-app.md`
   - **When** `pnpm -r lint` executes
   - **Then** cold SaaS chrome colors, physical horizontal CSS (`margin-left`, `left`, etc. outside `dir="ltr"`), Arabic `letter-spacing != 0` / `line-height: normal`, proportional numeric fonts, and layout-thrashing button transitions fail the build.

## 4. Explicit Non-Goals

- Does NOT redesign Today Command View, Codex, Gear Locker, or Batch Mode screens (handled in `SLICE-13`–`SLICE-15`).
- Does NOT modify `packages/food-core/src/types.ts` or any `fixtures/**` files.

## 5. Verification Commands

- `pnpm -r typecheck`
- `pnpm -r lint`
- `pnpm --filter ui-app test -- --run`
- `pnpm --filter ui-app test:visual src/design/workbench-tokens.spec.ts`

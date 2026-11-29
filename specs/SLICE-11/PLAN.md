# PLAN: SLICE-11 W3C DTCG 2025.10 Token Pipeline, RTL Typography, 3D Pushable CTA & 10-Rule Lint Gate

## 1. Stage 1 Artifacts (Authored Before TSX)
- `packages/ui-app/design/tokens/base.tokens.json`: W3C DTCG 2025.10 structured object tokens (Palette 1 oklch/srgb colors, Warm Espresso scrim, spacing/radii/sizes, composite borders/shadows, 3 spring curves `stampUnlock` 520ms, `tactilePop` 380ms, `cozyDrawer` 400ms zero-bounce, `34ms` active press detent).
- `packages/ui-app/design/tokens/theme-light.tokens.json`: Daylight Terracotta & Stoneware modifier.
- `packages/ui-app/design/tokens/theme-evening-dark.tokens.json`: Evening Stovetop Dark (`#1C1714`) modifier.
- `packages/ui-app/design/tokens/typography-latin.tokens.json`: Fraunces + IBM Plex Sans Latin script modifier (`20px` Cook step).
- `packages/ui-app/design/tokens/typography-arabic.tokens.json`: El Messiri + IBM Plex Sans Arabic RTL script modifier (`1.35` headings, `1.75` body, `letter-spacing: 0`, `22px` Cook step).
- `packages/ui-app/design/kitchenos.resolver.json`: W3C DTCG 2025.10 Resolver combining base + theme + script modifiers.
- `packages/ui-app/design/tokens.json`: Updated to Palette 1 + tactile tokens while preserving all SLICE-07..10 semantic token names.
- `packages/ui-app/design/LAYOUT_SPECS.md`: Encodes `390x844px` thumb-zone pixel bands (Hard `0–152px`, Stretch `152–557px`, Natural `557–844px`), `>=48x48px` touch targets (`>=8px` gap), `1280px` desktop grids, and 4 redesigned screen contracts.

## 2. Compiler, Contrast Checker & 10-Rule Lint Gate
- `packages/ui-app/scripts/compile-tokens.mjs`: Resolves `design/tokens.json` + `design/kitchenos.resolver.json` structured DTCG 2025.10 objects into `src/styles/tokens.css` (`:root`, `[data-theme="evening"]`, `html[lang="ar"]`).
- `packages/ui-app/scripts/check-contrast.mjs`: Automated WCAG 2.2 AA/AAA contrast audit for daylight, evening dark, and Warm Espresso scrim (`alpha >= 0.72`) over `#FFFFFF`.
- `packages/ui-app/.stylelintrc.json`: Stylelint + `stylelint-use-logical` config banning physical horizontal CSS properties.
- `packages/ui-app/scripts/lint-tokens.mjs`: Enforces all 10 falsifiable rules from `.agents/plugins/kitchen-os-food/rules/ui-app.md` across CSS/TS/TSX.

## 3. Stage 2 Primitives, Typography & Tactile Hooks
- `packages/ui-app/src/design/formatNumber.ts`: `formatNumber`, `formatTimer`, `normalizeArabicSearch`.
- `packages/ui-app/src/design/NumericStat.tsx` + `NumericStat.module.css`: Isolated `dir="ltr"` `unicode-bidi: isolate` tabular-nums stat readout.
- `packages/ui-app/src/design/paperGrain.ts`: Cached `200x200` SVG `feTurbulence` data-URI grain overlay (`<=2%` opacity).
- `packages/ui-app/src/design/useTactileAudio.ts`: Gesture-unlocked `<500ms` Web Audio synthesizer with 1-tap mute toggle.
- `packages/ui-app/src/components/Icon.tsx` + `Icon.module.css`: `<Icon name rtl="mirror" | "never" | "localise" />` on `24x24` grid with `1.75px` rounded strokes.
- `packages/ui-app/src/components/Button.tsx` + `Button.module.css`: 3-layer GPU-composited 3D Pushable CTA (`.shadow`, `.edge`, `.front`) with `34ms` `translateY()` detent and reduced-motion fallback.
- `packages/ui-app/src/main.tsx` + `src/styles/global.css`: Self-hosted Fraunces, El Messiri, IBM Plex Sans, IBM Plex Sans Arabic + Evening Stovetop & Arabic RTL rules.

## 4. Verification Commands
- `npm run typecheck`
- `npm run lint`
- `npm test --workspace=ui-app`
- `npm run build --workspace=ui-app`
- Playwright visual capture & inspection across `390x844` + `1280x800`, EN + AR RTL, Daylight + Evening Stovetop Dark.

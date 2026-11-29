# LAYOUT_SPECS: Kitchen OS Tactile Culinary Workbench (`packages/ui-app`)

## 1. Breakpoints, Containers & 390x844px Thumb-Zone Bands

All layout metrics consume semantic CSS custom properties compiled from `design/tokens/base.tokens.json` + `design/kitchenos.resolver.json` (`Palette 1: Terracotta & Stoneware` + `Evening Stovetop Dark`) alongside `design/tokens.json`.

| Viewport Profile  | Width                  | Container Max-Width                                      | Grid Track Template                                            | Horizontal Gutter         | Column Gap                | Row Gap          |
| ----------------- | ---------------------- | -------------------------------------------------------- | -------------------------------------------------------------- | ------------------------- | ------------------------- | ---------------- |
| Mobile Portrait   | `390px` (`< 768px`)    | `100%` (`358px` inner track after `16px` inline margins) | `1fr` (single column)                                          | `var(--space-4)` (`16px`) | `var(--space-4)`          | `var(--space-4)` |
| Desktop Workbench | `1280px` (`>= 1024px`) | `var(--size-container-desktop)` (`1200px` centered)      | `minmax(0, 7fr) minmax(360px, 5fr)` (asymmetric workbench)     | `var(--space-8)` (`32px`) | `var(--space-6)` (`24px`) | `var(--space-6)` |

### 390x844px Mobile Thumb-Zone Pixel Bands (`05-springs-and-thumb-zones.png`)

| Zone         | Vertical Pixel Band  | Viewport Share | Assigned Controls                                                                                             |
| ------------ | -------------------- | -------------- | ------------------------------------------------------------------------------------------------------------- |
| Hard Zone    | `0px – 152px`        | Top `0–18%`    | Passive Wave badge, Wake-Lock status dot, `48x48px` Audio Mute toggle, `48x48px` Evening Stovetop Dark toggle |
| Stretch Zone | `152px – 557px`      | Mid `18–66%`   | `14px` sunken Daily Protein Bar, `4:3` Dish Cards (`268px` tall), Codex filters, inline Cook step & cues      |
| Natural Zone | `557px – 844px`      | Bot `66–100%`  | `56px` Terracotta 3D Pushable CTA (`34ms` detent), Low-Battery Escape Hatch (`52px`), `64px` 4-tab Bottom Bar |

## 2. Arabic RTL & Bilingual Typography Rules (`ADR-004`)

- Set document language and text direction dynamically (`lang="en" dir="ltr"` or `lang="ar" dir="rtl"`), and mark bilingual meal/ingredient strings with `dir="auto"`.
- Use CSS Logical Properties exclusively (`margin-inline`, `padding-inline`, `inset-inline-start`, `inset-inline-end`, `text-align: start`) outside explicit `dir="ltr"` timer/playback clusters.
- Pair `Fraunces` (EN display) / `El Messiri` (AR display, `line-height: 1.35`, `letter-spacing: 0`) with `IBM Plex Sans` (EN UI/body, `20px` Cook step) / `IBM Plex Sans Arabic` (AR UI/body, `line-height: 1.75`, `letter-spacing: 0`, `22px` Cook step).
- Format all numeric counters, grams, timers, and EGP prices with `Intl.NumberFormat("ar-EG-u-nu-latn")` wrapped in `<span dir="ltr" style="unicode-bidi: isolate">` with `font-variant-numeric: tabular-nums`. Never apply `El Messiri`, `Tajawal`, `Readex Pro`, or `Almarai` to `.stat-num`, `.timer-display`, or `.price-egp`.
- Wrap pill rows with `flex-wrap: wrap` and enforce `min-width: 0` + `overflow-wrap: anywhere` so `document.documentElement.scrollWidth <= window.innerWidth` at `390px` and `1280px`.

## 3. Touch Targets, Spring Physics & Reduced Motion (`ADR-003`)

- Primary buttons, gear sockets, step checkboxes, and timer chips enforce `min-height: var(--size-touch-min)` (`48px`), compact filter pills `>= 44px`, and neighbor spacing `>= var(--space-2)` (`8px`).
- 3D Pushable CTAs animate strictly `transform: translateY()` across `.shadow`, `.edge`, and `.front` layers (`34ms` active press detent, `250ms` hover rise, `600ms` release return).
- Include all 3 CSS `linear()` spring curves: `stampUnlock` (`520ms`, `1.152` peak), `tactilePop` (`380ms`, `1.075` peak), and `cozyDrawer` (`400ms`, zero-bounce `1.003` max).
- Under `@media (prefers-reduced-motion: reduce)`, collapse bounce/flips to instant/opacity transitions.

## 4. Screen Blueprints (`SLICE-07`–`SLICE-15`)

### A. Specimen Workbench & Token Showcase (`SLICE-07` / `SLICE-11`)
- Header strip with language toggle (`EN / عربي`), Evening Stovetop Dark toggle, and Audio Mute toggle (`>= 48x48px`).
- Demonstrates Palette 1 stoneware surfaces, `200x200` cached SVG paper grain canvas, 3D Pushable CTA, `<Icon rtl>` directional vs. non-mirrored cookware glyphs, and isolated tabular numerals.

### B. Today Command View & Recipe Codex (`SLICE-10` / `SLICE-13`)
- **4:3 Dish Card (`01-component-anatomy.png`, `02-aspect-and-scrim.png`):**
  - `aspect-ratio: 4 / 3` (`268px` tall on `390px` mobile, `285px` on 3-col `1280px` desktop).
  - Top-start Mastery Seal (Roman I / II / III brass or sage stamp).
  - Bottom `26%` Warm Espresso scrim (`#1E1612`, `alpha 0.85 -> 0.72`) containing ONLY the Prep Time Pill and `<= 3` monochrome `18x18px` gear icons.
  - Editorial title sits **below** the photo (`line-clamp: 2`), followed by a single-row 3-stat tabular strip (`Protein | Fat | Cost EGP`).
- **Three Culinary Archetype Frames:** Batch Base (`1:1` inset tile, recessed clay `#ECE4D6`, dashed border), Plated Meal (`4:3` stoneware `#FFFDF8`), Daily Dessert Reward (`#FDF1D6` honey-cream, `2px solid #8C2D46` cocoa-berry rim, `520ms` 180-deg flip on unlock).
- **Daily Protein Bar:** `14px` sunken clay trough (`#ECE4D6`) with 4 meal dividers, `80%` brass Dessert Unlock notch, and localized `+Ng` floating pill anchored beside completed meals.
- **Natural Zone Dock:** `56px` Terracotta 3D Pushable CTA + `52px` Low-Battery Escape Hatch above the `64px` 4-tab Bottom Nav (`Today`, `Codex`, `Locker`, `Batch`).
- **Recipe Codex:** Arabic-normalized instant search (`48px` tall), scrollable filter chips (`All`, `Playable`, `Workaround`, `Locked`, `Batch Bases`, `Desserts`), `1-col` mobile / `3-col` (`repeat(3, minmax(0, 1fr))`) desktop grid + `520px` slide-over Recipe Sheet.

### C. Gear Locker Daylight Pegboard & What-If Unlock Drawer (`SLICE-08` / `SLICE-14`)
- Recessed `#ECE4D6` pegboard tray (`padding: 12px`): `2-col` grid (`min-height: 124px`) at `390px`, `3-col` grouped grid (`Heat Source`, `Vessels`, `Prep Tools`, `Cold`) + permanent right What-If Unlock Inspector (`minmax(380px, 5fr)`) at `1280px`.
- 3 physical socket states: Equipped (`#FFFDF8` raised tile, `2px solid #2E6A4E` Herb Sage border, `3px` `#1E4B36` bevel, active burner dot), Recessed Stored Owned (`#ECE4D6` inset cavity shadow, `0.65` icon opacity), Unowned Blueprint (`1.5px dashed #857665`, `+N dishes` connector pill, Monster Hunter-style Wishlist pin).
- On `390px` mobile, tapping any Blueprint socket opens the `400ms` Cozy Drawer Settle bottom drawer (`max-height: 72dvh`) with 4:3 unlocked dish previews and a `56px` Terracotta 3D CTA.

### D. Weekly Planner & Pre-Shop Grocery List (`SLICE-09`)
- 4 live telemetry pills (`Weekly Cost`, `Avg Protein`, `Package Waste`, `Active Prep`), Wave A/B lock & shuffle cards, and aisle-grouped grocery checklist with editable local EGP prices.

### E. Wake-Locked Cook & Batch Mode Cockpit (`SLICE-10` / `SLICE-15`)
- Mobile `390x844px` locked grid (`min-height: 100dvh; grid-template-rows: 56px auto 1fr auto`):
  - Row 1 (Hard Zone): Exit (`48x48px`), sage Wake-Lock status dot, `Guided | Pro` mastery override pill, Mute (`48x48px`).
  - Row 2 (Stretch Zone): Logical linear step progress bar (advances RTL in Arabic) + clockwise circular SVG Floating Burner Timer HUD (`dir="ltr"` digits).
  - Row 3 (Scrollable Stage): `20px` EN / `22px` AR step instructions with inline scaled gram pills (`#FDF1D6`) and tap-to-start inline timer chips, heat-dial pill, and expandable "What to Look For" sensory doneness drawer; Level 2–3 switches to zero-scroll Mastered Pro Card Chef's Ticket.
  - Row 4 (Natural Zone): Mirrored `64x56px` Previous button beside full-flex `56px` Terracotta 3D Pushable CTA (`Step Complete` / `Finish & Snap Dish`).
- Desktop `1280px`: `grid-template-columns: 320px minmax(0, 1fr); gap: 24px` with persistent left scaled-ingredient checklist & active burner timers.

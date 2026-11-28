# LAYOUT_SPECS: Kitchen OS Tactile Workbench (`packages/ui-app`)

## 1. Breakpoints, Containers & Grid Tracks

All layout metrics consume semantic tokens defined in `packages/ui-app/design/tokens.json`.

| Viewport Profile  | Width                  | Container Max-Width                                  | Grid Track Template                                                    | Horizontal Gutter         | Column Gap                | Row Gap          |
| ----------------- | ---------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------- | ------------------------- | ---------------- |
| Mobile Portrait   | `390px` (`< 768px`)    | `100%` (`min-width: 0`)                              | `1fr` (single column)                                                  | `var(--space-4)` (`16px`) | `var(--space-4)`          | `var(--space-4)` |
| Desktop Workbench | `1280px` (`>= 1024px`) | `var(--size-container-desktop)` (`1080px`, centered) | `minmax(0, 7fr) minmax(0, 5fr)` (workbench primary + telemetry column) | `var(--space-8)` (`32px`) | `var(--space-6)` (`24px`) | `var(--space-6)` |

## 2. Arabic RTL & Bidirectional Flow Rules

- Set document language and text direction dynamically (`lang="en" dir="ltr"` or `lang="ar" dir="rtl"`), and mark data-driven bilingual fields (`name_ar`, `method_note_ar`) with `dir="auto"`.
- Use CSS Logical Properties exclusively (`margin-inline`, `padding-inline`, `inset-inline-start`, `inset-inline-end`, `text-align: start`) so Arabic copy flips horizontally without asymmetric alignment shifts.
- Wrap all pill rows with `flex-wrap: wrap` and set `min-width: 0` + `overflow-wrap: anywhere` on grid children so Arabic phrases and long English labels wrap inside `390px` frames with `document.documentElement.scrollWidth <= window.innerWidth`.
- Render tabular numerals (`font-variant-numeric: tabular-nums` + `var(--font-family-mono)`) inside `MetricPill` and `ProgressBar` value readouts while keeping metric units (`g protein`, `g fat`, `EGP`, `min`) neutral and free of moralized labels.

## 3. Touch Targets, Keyboard Focus & Reduced Motion

- Interactive primitives (`Button`, `GearTile`) enforce `min-height: var(--size-touch-min)` (`44px`), visible keyboard outline `var(--border-width-focus) solid var(--color-border-focus)`, and `outline-offset: var(--size-focus-offset)`.
- Under `@media (prefers-reduced-motion: reduce)` or Playwright `{ animations: "disabled" }`, `--duration-fast` and `--duration-normal` collapse cleanly without visual shift.

## 4. Screen Blueprints Across Milestone M3 (`SLICE-07`–`SLICE-10`)

### A. Primitive Specimen Workbench (`SLICE-07`)

- **Header Band:** Full-width flex bar (`justify-content: space-between; align-items: center; gap: var(--space-3); flex-wrap: wrap`) displaying view title, active direction/currency badge, and bilingual `EN / عربي` `Button`.
- **Two-Zone Grid:**
  - `390px`: vertical stack (`gap: var(--space-4)`) of Card variants, MetricPill groups, ProgressBar gauges, 2-column GearTile rack (`repeat(2, minmax(0, 1fr))`), and full-width touch action Buttons.
  - `1280px`: `minmax(0, 7fr)` left showcase (Cards, ProgressBar gauges, Action buttons) paired with `minmax(0, 5fr)` right column (3-column / 2-column GearTile hardware rack + telemetry pills).

### B. Gear Locker & What-If Unlock Drawer (`SLICE-08`)

- **Equipped Rack Strip:** Horizontal wrap group of equipped `GearTile` cards using `var(--color-surface-rack)`.
- **Unowned Upgrade Grid:** `repeat(2, minmax(0, 1fr))` at `390px`, `repeat(3, minmax(0, 1fr))` at `1280px` (`gap: var(--space-3)`), each tile `min-height: var(--size-tile-min-height)` (`116px`) showing `+N recipes` `MetricPill` and opening a single bottom/side What-If Unlock Drawer.

### C. Weekly Planner & Pre-Shop Cross-Off Checklist (`SLICE-09`)

- **Top Telemetry Strip:** Single `flex-wrap` strip containing exact 4 `MetricPill` readouts (`Weekly Cost`, `Avg Protein`, `Package Waste`, `Active Prep`).
- **Wave Containers:** At `390px`, vertical Wave A (`Days 1–3`) followed by Wave B (`Days 4–7`); at `1280px`, `repeat(2, minmax(0, 1fr))` side-by-side Wave cards (`gap: var(--space-6)`).
- **Aisle-Grouped Grocery Checklist:** Grouped `Card` sections with `min-height: var(--size-touch-min)` checkable rows and inline EGP price input controls.

### D. Today Command View & Wake-Locked Batch Mode (`SLICE-10`)

- **Today Command View Strict 3-Card Rule (`390px` & `1280px`):**
  1. **Card 1 (`Next Assembly <=10m`):** Elevated `Card` displaying component chips (`<= 2 dishes`), prep time `MetricPill`, single `"Ate This"` `Button`, and secondary `"Low Battery Today"` escape `Button`.
  2. **Card 2 (`Protein Floor Bar`):** Inset/default `Card` displaying a single `ProgressBar` (`g protein / target`) with zero dense multi-axis charts.
  3. **Card 3 (`Highlighted Dessert Reward Slot`):** Reward-surface `Card` highlighting tonight's no-bake protein dessert (`kcal`, `g protein`, `g fat`, `min` pills).
- **Wake-Locked Batch Mode:** Sticky top wake-status banner (`min-height: var(--size-touch-min)` showing Wake Lock active or manual keep-awake notice) above single-burner interleaved (`1fr`) or dual-lane (`repeat(2, minmax(0, 1fr))`) chronological step `Card` items ordered `"Worst Task First"`.

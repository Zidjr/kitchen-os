# SLICE-15 Specification — Wake-Locked Cook & Batch Mode Cockpit

## 1. Objective
Upgrade Kitchen OS's Wake-Locked Batch Mode into a tactile, zero-scroll-back Cook & Batch Cockpit engineered for wet hands on a single-hotplate Egyptian countertop, featuring large-type guided steps with inline scaled gram pills, tap-to-start floating burner timers, a single-hotplate sensory doneness drawer, automatic Guided vs. Mastered Pro Card density switching, and a persistent desktop ingredient rail.

## 2. Visual & Interaction Contract
1. **Large-Type Active Step Stage (`--dtcg-typography-cook-step-size`)**:
   - Renders step instruction text at `20px` EN (`1.5` line-height) and `22px` AR (`1.75` line-height).
   - **Zero-scroll-back inline scaled gram pills**: every ingredient used in the active step displays inline inside `--dtcg-color-accent-honey-surface` chips scaled by a `1x | 2x | 4x` servings stepper (`dir="ltr"` tabular `NumericStat`).
   - **Tap-to-start inline timer chips**: tapping a step duration chip starts a live countdown in the Floating Burner Timer HUD.
2. **Clockwise SVG Floating Burner Timer HUD (`data-testid="floating-burner-hud"`)**:
   - Renders a clockwise radial SVG ring (`--size-timer-ring-size`), strictly `dir="ltr"` `MM:SS` countdown (`NumericStat kind="timer"`), and `>=44px` Play/Pause and Reset controls.
   - Rings a procedural timer bell cue (`<= 420ms`) upon countdown expiry when chime is enabled.
3. **Single-Hotplate Heat-Dial & "What to Look For" Sensory Doneness Drawer**:
   - Displays a clear heat-dial pill (`HOTPLATE: MED-HIGH`, `HOTPLATE: LOW SIMMER`, or `NO HEAT · COUNTER PREP`).
   - Collapsible "What to Look For" drawer (`aria-expanded`) provides visual, aroma, and texture cues tailored to covered-pan / single-hotplate execution.
4. **Mastery Density Switch (`Guided | Pro`) & Thumb-Zone Action Bar**:
   - Automatically selects `Pro` Chef's Ticket when wave components have graduated to Mastered (`PRO_CARD`), with a 1-tap `Guided | Pro` override pill (`data-testid="cockpit-density-toggle"`).
   - Guided mode provides a `88px` thumb-zone footer with a `64x56px` mirrored Prev button (`<Icon name="chevron-left" rtl="mirror" />`) and a `56px` Terracotta 3D Pushable Next / Done CTA.
   - Pro mode renders a compact zero-scroll Chef's Ticket listing every wave step with inline timer triggers and scaled ingredients.
5. **Desktop Split Rail (`320px minmax(0, 1fr)`)**:
   - On `>= 1024px`, displays a sticky left rail with a tap-to-strike aggregated ingredient checklist and active burner timers.
6. **Backward Compatibility**:
   - Preserves every SLICE-10 `today-and-batch.test.tsx` contract (`wake-lock-banner`, `batch-steps-grid`, `step-done-toggle-<idx>`, `complete-wave-button`, `batch-streak-pill`, `zen-mode-toggle`, `zen-mode-badge`, `dessert-timing-toggle`, `PRO_CARD`, JSON/Markdown portability).

## 3. Acceptance Criteria
- `npm run typecheck`, `npm run lint`, and `npm test --workspace=ui-app` pass with zero errors.
- All existing `today-and-batch.test.tsx` tests pass unmodified alongside new `cook-batch-cockpit.test.tsx`.
- Visual inspection on `390x844` and `1280x800` in EN LTR, AR RTL, and Evening Stovetop Dark confirms zero horizontal overflow and clear legibility.

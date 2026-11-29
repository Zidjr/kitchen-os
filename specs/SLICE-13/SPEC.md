# SPEC: SLICE-13 Today Command View & Recipe Codex Redesign

- **Status:** Active
- **Target Packages:** `packages/ui-app`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-13"`
- **References:** `docs/UX_GAME_BLUEPRINT.md`, `design/references/01-component-anatomy.png`, `02-aspect-and-scrim.png`, `05-springs-and-thumb-zones.png`, `packages/ui-app/design/LAYOUT_SPECS.md`

## 1. Outcome & Rationale

Upgrades the daily execution hub (`TodayCommandView`) and adds the visual `RecipeCodexView` (`?view=codex`) using Palette 1 stoneware tokens, strict `4:3` Dish Cards, the `14px` sunken Daily Protein Trough, the `520ms` 3D-flipping Daily Dessert Reward card, and the `64px` 4-tab bottom thumb navigation bar (`Today`, `Codex`, `Locker`, `Batch`) with 1-tap Evening Stovetop Dark and Audio Mute toggles.

## 2. EARS / Given-When-Then Acceptance Criteria

1. **Dish Card Anatomy (`DishCard`):**
   - **Given** a recipe or batch base rendered in Today or Recipe Codex
   - **When** displayed in EN LTR or AR RTL
   - **Then** the `4:3` photo or blueprint frame carries ONLY the top-start Roman `I`/`II`/`III` Mastery Seal and a bottom `26%` Warm Espresso scrim (`alpha >= 0.72`) containing ONLY the Prep Time Pill and `<= 3` monochrome `18x18` gear icons; the dish title sits **below** the photo (`line-clamp: 2`) above a single-row 3-stat tabular strip (`Protein | Fat | Cost EGP`).
2. **Today Command View Strict 3-Card Hierarchy:**
   - **Given** an active weekly plan on `TodayCommandView`
   - **When** loaded on mobile (`390x844`) or desktop (`1280x800`)
   - **Then** `today-cards-grid` renders strictly 3 cards: (1) Plated Next Assembly Card with `1:1` inset clay dashed Batch Base chips, `56px` 3D Pushable `Ate This` CTA, and `52px` `Low Battery Today` escape pill; (2) `14px` sunken clay Daily Protein Trough with 4 dividers, `80%` brass Dessert Unlock notch, isolated `NumericStat`, and localized `+Ng` feedback pill; (3) `#FDF1D6` honey-cream Daily Dessert Reward card with `2px` cocoa-berry rim that performs a `520ms` `rotateY(180deg)` unlock flip (or crossfade under `prefers-reduced-motion`).
3. **Recipe Codex (`?view=codex`) & `520px` Slide-Over Sheet:**
   - **Given** the workspace recipe & batch catalog
   - **When** searching with Arabic-normalized input or filtering (`All`, `Playable`, `Workaround`, `Locked`, `Batch Bases`, `Desserts`)
   - **Then** cards render in 3 visual states (Unlocked, Workaround amber border + chip, Locked `65%` desaturated with direct Gear Locker jump), and selecting any unlocked card opens a `520px` slide-over Recipe Sheet previewing Guided vs. Pro steps and Cook & Snap capture.
4. **Navigation, Theme & Audio Controls:**
   - **Given** any view in `App`
   - **When** toggling Evening Stovetop Dark (`data-theme="evening"`) or Audio Mute (`48x48` buttons)
   - **Then** the dark palette and mute preference persist cleanly and all `SLICE-07`–`SLICE-12` tests remain green.

## 3. Explicit Non-Goals

- Does NOT redesign Gear Locker (`SLICE-14`) or the full Cook & Batch Cockpit (`SLICE-15`).
- Does NOT add calorie diaries, health scores, or public leaderboards.

## 4. Verification Commands

- `npm run typecheck`
- `npm run lint`
- `npm test --workspace=ui-app`
- `npm run build --workspace=ui-app`

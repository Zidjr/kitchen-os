# SPEC: SLICE-10 Today Command View, Daily Dessert Reward, Low-Battery Hatch, Wake-Locked Batch Mode & Offline PWA

- **Status:** Approved
- **Target Packages:** `packages/ui-app` (consuming `food-core` domain helpers and `storage-local` `StoragePort`, `DexieStorageAdapter`, `retention`, and `portability` APIs)
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-10"`

## 1. Outcome & Rationale

Delivers the tactile daily command center (**Today Command View** at `/?view=today`) and weekend batch companion (**Wake-Locked Batch Mode** at `/?view=batch`), plus offline PWA installability and JSON/Markdown portability, while leaving `/` (`SLICE-07`), `/?view=gear` (`SLICE-08`), and `/?view=planner` (`SLICE-09`) completely unchanged. Users complete planned meals in one tap with zero manual calorie entry, trigger a `+24h` Low-Battery rescue swap under strict hardware and shelf-life limits, keep the screen awake across background switches in batch prep, graduate to condensed `PRO_CARD` instructions after 3 cooks, mask streak pressure in Zen Mode, export lossless workspace backups, and reload reliably while offline.

## 2. Data Contracts & DTOs

- Reuses existing domain DTOs (`SavedWeeklyPlanRecord`, `WeeklyPlanResult`, `LowBatteryShiftResult`, `ComponentShiftNotice`, `BatchPrepTimeline`, `BatchTimelineStep`, `MealHistoryEntry`, `BatchSessionRecord`, `PrepStreakState`, `RetentionDisplayProjection`, `MasteryProgress`, `UserProfile`, `WorkspaceExportSnapshot`) with zero edits to `packages/food-core/src/types.ts`.
- Uses `triggerLowBatteryShift`, `buildBatchPrepTimeline`, `toMealHistoryEntry`, `calculateMealEconomics`, `evaluateMealPlayability`, `deriveLoadout` from `food-core`.
- Uses `StoragePort` (`appendMealHistory`, `recordBatchCompletion`, `setZenMode`, `getStreakState`, `getMasteryMap`, `saveWeeklyPlan`, `saveProfile`, `exportSnapshot`, `importSnapshot`), `projectRetentionDisplay`, `getMasteryProgress`, `serializeWorkspaceJson`, `parseWorkspaceJson`, and `exportWorkspaceMarkdown` from `storage-local`.
- Reuses `ensureInitialWeeklyPlan`, `rebuildWeeklyPlanResult`, and `applyIngredientPriceOverrides` from `src/state/weeklyPlannerModel.ts`.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **Strict 3-Card Today Command View (`/?view=today`):**
   - **Given** an active weekly plan hydrated from `StoragePort`
   - **When** the user opens `/?view=today` under `390x844` or `1280x800` in EN (`ltr`) or AR (`rtl`)
   - **Then** the main Today grid renders strictly 3 canonical `Card` containers:
     1. `Next Assembly <=10m` (`surface="elevated"`): displays next unconsumed scheduled meal, component chips (`<= 2` dishes), workaround notice (when active), prep time `MetricPill`, primary `"Ate This"` button, and secondary `"Low Battery Today"` escape button.
     2. `Protein Floor Bar` (`surface="default"`): displays a single `ProgressBar` comparing consumed daily protein against `profile.daily_protein_floor_g` alongside neutral planned-day helper text (zero dense multi-axis charts).
     3. `Highlighted Dessert Reward Slot` (`surface="reward"`): spotlights today's no-bake protein dessert (`EVENING` or `MORNING` timing per `profile.dessert_timing`) with `kcal`, `protein`, `fat`, and `min` `MetricPill` badges plus `"Ate This"` button.
2. **One-Tap `"Ate This"` & `"Low Battery Today"` Escape Hatch:**
   - **Given** a scheduled day rendered on `/?view=today`
   - **When** the user activates `"Ate This"`
   - **Then** a validated `MealHistoryEntry` (`toMealHistoryEntry`) is persisted once per `(day_index, slot)` via `StoragePort.appendMealHistory`, incrementing the Protein Floor `ProgressBar` (`<= daily_protein_floor_g` progress persisted across reloads); AND **when** the user activates `"Low Battery Today"`
   - **Then** `triggerLowBatteryShift` selects the minimum-cost compliant rescue meal (`<=5 min`, `<=2 dishes`, `no_chop_eligible`, or Flex fallback; zero `LOCKED` or expired components), commits the rebuilt `SavedWeeklyPlanRecord` via `saveWeeklyPlan`, displays bilingual `+24h` shift / `FREEZE_PROMPT` / `EXPIRY_WARNING` component notices, and surfaces explicit error banners on storage failure without corrupting local state.
3. **Wake-Locked Batch Mode, Step Chime, `PRO_CARD` Mastery & Zen Mode (`/?view=batch`):**
   - **Given** the user opens `/?view=batch` for Wave A (`Days 1–3`) or Wave B (`Days 4–7`)
   - **When** Screen Wake Lock is attempted on mount/interaction
   - **Then** a sticky top status bar (`min-height: var(--size-touch-min)`) shows active wake lock status, automatically re-acquires on `document` `visibilitychange` when returning to `"visible"`, and falls back to `"Wake Lock Unavailable — Keep Screen Awake Manually"` when unsupported or rejected; timeline steps render in `"Worst Task First"` interleaved order (`1fr` on 1 burner lane, `repeat(2, minmax(0, 1fr))` on `>=2` lanes) with optional Web Audio completion chimes; completing a batch session calls `recordBatchCompletion`, graduating components at `cook_count >= 3` to condensed **`PRO_CARD`** mode; and toggling `Zen Mode` (`setZenMode`) masks numeric weekly streak and freeze counters behind a calm badge across reloads.
4. **Offline PWA Caching & One-Click JSON/Markdown Export:**
   - **Given** a built production preview (`pnpm build && pnpm preview`) and workspace state in IndexedDB
   - **When** the user reloads `/?view=today` while browser network connectivity is offline after Service Worker activation
   - **Then** `sw.js` serves the cached app shell, assets, and self-hosted fonts reliably with IndexedDB state intact; AND activating `"Export JSON"` or `"Export Markdown"` emits valid canonical `serializeWorkspaceJson` / `exportWorkspaceMarkdown` downloads (with lossless restore via JSON import).

## 4. Hard Invariants

- Imports strictly from `food-core` and `storage-local`; zero new external npm dependencies (`vite` native SW emitter in `vite.config.ts`).
- Reuses strictly canonical `{Card, MetricPill, ProgressBar, GearTile, Button}` components.
- Zero raw hex colors, zero off-scale CSS dimension literals outside `design/tokens.json`, zero prose UI adjectives, and zero disallowed anti-feature tokens/modules.
- Preserves `/`, `/?view=gear`, and `/?view=planner` pixel layouts and existing Playwright visual snapshots verbatim.

## 5. Explicit Non-Goals

- Adding manual calorie diaries, gram-level pantry decrements, punitive HP mechanics, or public leaderboards.
- Modifying committed files under `fixtures/**`, `SLICE-07`, `SLICE-08`, or `SLICE-09` tests/specs.

## 6. Verification Command

- Oracle check: `pnpm --filter ui-app test:visual src/views/today-and-batch.spec.ts`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run && pnpm --filter ui-app build`

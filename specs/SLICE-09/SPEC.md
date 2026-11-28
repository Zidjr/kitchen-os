# SPEC: SLICE-09 3-Minute Lock & Shuffle Weekly Planner & Package-Overlap Grocery List

- **Status:** Approved
- **Target Packages:** `packages/ui-app` (consuming `food-core` scheduler, boredom, economics, and timeline functions read-only alongside `storage-local` `StoragePort`, `DexieStorageAdapter`, and starter catalog)
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-09"`

## 1. Outcome & Rationale

Delivers the interactive **Weekly Planner Grid** and **Aisle-Grouped Pre-Shop Cross-Off Grocery List** at `/?view=planner` (`?lang=en` / `?lang=ar`) while keeping `/` (`SLICE-07`) and `/?view=gear` (`SLICE-08`) unmodified. Users lock favorite day/slot assignments, shuffle unlocked slots in `<200ms` under strict hardware/cooldown/fridge-life constraints, preview marginal-grocery-delta meal replacements before applying swaps, check off items already stocked at home, and override local EGP `/kg` prices with live cost and waste updates persisted to IndexedDB.

## 2. Data Contracts & DTOs

- Reuses existing DTOs (`SavedWeeklyPlanRecord`, `WeeklyPlanResult`, `MealSwapInput`, `MealSwapCandidate`, `PlanEconomicsSummary`, `ShoppingListItem`, `UserProfile`, `BatchComponent`, `AssemblyMeal`, `Ingredient`, `EquipmentItem`) with zero modifications to `packages/food-core/src/types.ts`.
- Uses `generateWeeklyPlan`, `rankMealSwapCandidates`, `evaluatePlanEconomics`, `simulateScheduleBoredom`, `evaluateMealPlayability`, `buildBatchPrepTimeline`, `deriveLoadout`, `createMulberry32`, and `AISLE_ORDER` from `food-core`.
- Uses `StoragePort` (`getActivePlan`, `saveWeeklyPlan`, `setShoppingItemChecked`, `setIngredientPriceOverride`), `toIsoWeekKey`, `DexieStorageAdapter`, and `InMemoryStorageAdapter` from `storage-local`.
- Preserves `"${dayIndex}:${slot}"` entries in `SavedWeeklyPlanRecord.locked_slots`, `"ingredient_id"` entries in `checked_ingredient_ids`, and EGP `/kg` overrides in `price_overrides_egp` across every save and shuffle mutation.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **Wave A / Wave B Cards & 4-Pill Telemetry Strip:**
   - **Given** a workspace loaded via `StoragePort`
   - **When** the user opens `/?view=planner` (with an existing active plan or automatic deterministic initialization when `activePlan === null`)
   - **Then** the top telemetry strip renders exact 4 `MetricPill` readouts (`Weekly Cost`, `Avg Protein`, `Package Waste`, `Active Prep`), Wave A (`Days 1–3`) and Wave B (`Days 4–7`) render stacked on `390px` and 2-column side-by-side (`repeat(2, minmax(0, 1fr))`) on `1280px`, and every slot entry displays neutral protein/cost/prep metrics plus `Lock` and `Swap` `Button` controls (`>=44px`).
2. **Lock Meal + Shuffle Unlocked:**
   - **Given** zero or more locked slot keys (`"${dayIndex}:${slot}"`) persisted in `SavedWeeklyPlanRecord.locked_slots`
   - **When** the user clicks `"Shuffle Unlocked"`
   - **Then** every locked slot retains its exact `meal.id`, unlocked slots rotate using deterministic marginal-cost/composite-score swaps in `<200ms`, zero `LOCKED` recipes enter the schedule, dinner boredom penalties stay `<0.50` (`all_dinners_under_half`), consecutive flavor repeats remain `0`, `checked_ingredient_ids` and `price_overrides_egp` are preserved, and the updated schedule persists via `StoragePort.saveWeeklyPlan`.
3. **Marginal-Delta Swap Drawer:**
   - **Given** any scheduled `(day_index, slot)` entry
   - **When** the user activates `"Swap"`
   - **Then** an accessible `role="dialog"` drawer (focus-trapped with `Escape` and backdrop dismissal) displays feasible replacements ranked ascending by `marginal_grocery_delta` (alongside `waste_delta_g`, `boredom_delta`, macros, and assembly time); closing without applying executes zero storage writes, whereas applying commits the swapped plan atomically and restores trigger focus.
4. **Aisle-Grouped Pre-Shop Cross-Off & Editable EGP Prices:**
   - **Given** an active schedule's aggregated ingredients
   - **When** the user toggles Pre-Shop Cross-Off checkboxes or submits a non-negative finite local EGP `/kg` override (`"Apply"` / `"Reset"`)
   - **Then** ingredients group strictly by `AISLE_ORDER`, Cross-Off calls `setShoppingItemChecked`, sets `already_have: true` (`packs_to_buy = 0`, `estimated_spend = 0`), updates live `Weekly Cost` / `Budget Delta` / checklist progress while keeping daily protein intact, EGP overrides reject negative or non-numeric input inline and recompute pack spend via `setIngredientPriceOverride` + `saveWeeklyPlan` (with rollback on write failures), and all state survives `page.reload()` in IndexedDB.
5. **Bilingual EN/AR RTL & Visual Baselines:**
   - **Given** `390x844` and `1280x800` viewports under `lang="en" dir="ltr"` and `lang="ar" dir="rtl"`
   - **When** running `pnpm --filter ui-app test:visual src/views/weekly-planner.spec.ts`
   - **Then** `document.fonts.ready` resolves (`status === "loaded"`), `scrollWidth <= innerWidth`, buttons meet `>=44px` height, Arabic copy preserves cursive joining, and PNG screenshots match with animations disabled.

## 4. Hard Invariants

- Imports strictly from `food-core` and `storage-local`; reuses strictly canonical `{Card, MetricPill, ProgressBar, GearTile, Button}` components.
- Zero raw hex colors, zero off-scale CSS dimension literals, zero prose UI adjectives, and zero disallowed anti-feature UI modules in `src/`.
- Never commits uncookable (`LOCKED`) slots, expired batch components, or consecutive-day dinner/flavor repeats.

## 5. Explicit Non-Goals

- Today Command View (`Next Assembly <=10m`, `Ate This`, `Low Battery Today`), Wake-Locked Batch Prep Timer, and `vite-plugin-pwa` Service Worker (`SLICE-10`).
- Modifying committed `SLICE-07` (`primitives.spec.ts`) or `SLICE-08` (`gear-locker.spec.ts`) specs or `packages/food-core/src/types.ts`.

## 6. Verification Command

- Oracle check: `pnpm --filter ui-app test:visual src/views/weekly-planner.spec.ts`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run && pnpm --filter ui-app build`

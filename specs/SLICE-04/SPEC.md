# SPEC: SLICE-04 Two-Wave Component Scheduler, Single-Burner Timeline & Low-Battery Shifter

- **Status:** Approved
- **Target Packages:** `packages/food-core`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-04"`

## 1. Outcome & Rationale

Completes Milestone M1 inside pure, deterministic `packages/food-core` by composing `SLICE-01`–`03` evaluators into a `< 200ms` seeded Two-Wave weekly scheduler, a single-burner (`heat_lanes == 1`) Worst-Task-First batch prep serializer with zero-heat passive interleaving, a full-week pooled marginal-grocery-delta meal swapper, and a Low-Battery `+24h` rescue shifter with freeze/expiry alerts.

## 2. Data Contracts & DTOs (`packages/food-core/src/types.ts`)

Additive extensions backwards compatible with `SLICE-01`–`03`:

- `AssemblyMeal`: optional `readonly is_flex?: boolean` (marks takeout/zero-prep fallback).
- `UserProfile`: optional `readonly dessert_timing?: DessertTiming` (`"MORNING" | "EVENING"`, default `"EVENING"`), `readonly weekday_day_indices?: readonly number[]` (default `[0, 1, 2, 3, 4]`), and `readonly prep_days?: readonly number[]` (default `[0, 3]`).
- `DomainErrorCode`: add `"NO_PLAYABLE_MEALS" | "INFEASIBLE_SCHEDULE" | "SLOT_NOT_FOUND" | "INVALID_SEED" | "INVALID_TIMELINE_INPUT"`.
- Scheduler DTOs: `WaveId`, `DessertTiming`, `CompositeObjectiveWeights`, `CompositeScoreBreakdown`, `WaveAssignment`, `WeeklyScheduleSlotEntry`, `WeeklyPlanInput`, `WeeklyPlanResult`, `BatchTimelineStepKind`, `BatchTimelineStep`, `BatchPrepTimelineInput`, `BatchPrepTimeline`, `MealSwapInput`, `MealSwapCandidate`, `LowBatteryAction`, `ComponentShiftNotice`, `LowBatteryShiftInput`, `LowBatteryShiftResult`.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **Two-Wave Partitioning & Fridge Shelf-Life Gate:**
   - **Given** days `0..6` partitioned into **Wave A (`0..2`, prep day `0`)** and **Wave B (`3..6`, prep day `3`)**
   - **When** validating or scheduling any meal referencing `BatchComponent`s (`component_ids` + `sauce_id`)
   - **Then** every component satisfies `(consume_day - prep_day) < comp.fridge_life_days`; a `3`-day poultry component is allowed on Days `0..2` and `3..5` and excluded on Day `6`.
2. **Hardware Gate, Weekday Caps & Daily Protein Dessert Slot:**
   - **Given** a `UserProfile`, `EquipmentItem[]` catalog, ingredients, components, and meals
   - **When** `generateWeeklyPlan` builds a weekly schedule (`LUNCH`, `DINNER`, `DESSERT`, plus `BREAKFAST` when breakfast candidates exist or custom `slots`)
   - **Then** `0%` `LOCKED` components/meals enter any schedule; weekday meals enforce `effective_assembly_min <= 10` & `dish_count <= 2`; every `DESSERT` satisfies no-bake (`0` effective heat caps & `passive_cook_min === 0`), `effective_assembly_min <= 5`, `150 <= kcal <= 300`, `protein_g >= 20`, `fat_g <= 6` (with `"MORNING" | "EVENING"` metadata); and simulated dinner boredom stays `< 0.50` with `blocked_count === 0`.
3. **Seeded `< 200ms` Composite Optimizer:**
   - **Given** `DEFAULT_SOLVER_WEIGHTS` (`cost: 0.35`, `waste: 0.25`, `boredom: 0.20`, `macro: 0.20`) and a finite numeric `seed`
   - **When** running `generateWeeklyPlan` across `mulberry32` greedy set-cover restarts (`R = 4`) + deterministic local swaps (`K = 4`)
   - **Then** repeated calls with the same `seed` yield identical plans matching `fixtures/SLICE-04/oracle.json` (`absTol = 1e-6`) and execute in `< 200ms`.
4. **Single-Burner Timeline Serializer (`buildBatchPrepTimeline`):**
   - **Given** wave batch components and derived `heat_lanes` (default `1`)
   - **When** heated tasks occupy heat lanes across `(active_heat_min + passive_cook_min)` (including `workaround_time_delta_min`) sorted **Worst Task First** (`total_min` desc, `dish_count` desc, `id` asc)
   - **Then** concurrent heat lanes never exceed `total_heat_lanes`, zero-heat prep tasks interleave sequentially into open `PASSIVE_SIMMER` windows (`interleaved_time_saved_min >= 0`), and heated tasks under `total_heat_lanes === 0` return `Err("INFEASIBLE_SCHEDULE")`.
5. **Marginal-Delta Swapper & Low-Battery `+24h` Shifter:**
   - **Given** an active schedule and `(target_day_index, target_slot)`
   - **When** `rankMealSwapCandidates` runs pooled `evaluatePlanEconomics` across feasible replacements
   - **Then** candidates sort by `marginal_grocery_delta` asc (`waste_delta_g`, `boredom_delta`, `meal.id` tie-breakers).
   - **When** `triggerLowBatteryShift` runs on `target_day_index`
   - **Then** tonight's slot switches to lowest-delta playable `no_chop_eligible && effective_assembly_min <= 5 && dish_count <= 2` plate (else `is_flex` fallback), displaced batch components evaluate `shifted_day = target_day_index + 1` against `fridge_life_days`, and emit `"FREEZE_PROMPT"` when expired & `freezer_safe`, `"EXPIRY_WARNING"` when expired & `!freezer_safe`, or `"SHIFT_SAFE_24H"` otherwise (EN + AR).

## 4. Hard Invariants

- `packages/food-core` remains 100% pure, deterministic TypeScript (`zero` DOM, `node:*`, I/O, DB, mocks, or `Math.random()`).
- Floating-point tolerances use `absTol = 1e-6` (comparison epsilon `1e-9`); invalid or infeasible inputs return `Result<T, DomainError>`.
- Solver loop uses fixed deterministic iteration bounds (`DEFAULT_MAX_RESTARTS = 4`, `DEFAULT_MAX_SWAP_ROUNDS = 4`) without wall-clock checks inside `food-core`.

## 5. Explicit Non-Goals

- Exclude IndexedDB persistence (`SLICE-05`), PDF/YouTube ingestion (`SLICE-06`), UI/Wake Lock rendering (`SLICE-07`–`10`), manual calorie diaries, gram pantry tracking, or retailer checkout APIs.

## 6. Verification Command

- Oracle check: `pnpm --filter food-core test src/scheduler.test.ts`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run`

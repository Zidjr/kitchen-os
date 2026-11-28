# PLAN: SLICE-04 — Two-Wave Component Scheduler, Single-Burner Timeline & Low-Battery Shifter

## 1. Scope & Exact File Manifest

Files to create or modify (no edits outside these paths during implementation):

1. `packages/food-core/src/types.ts` — Additive DTO updates: `is_flex?: boolean` on `AssemblyMeal`; optional `dessert_timing?`, `weekday_day_indices?`, `prep_days?` on `UserProfile`; append `DomainErrorCode` values (`NO_PLAYABLE_MEALS`, `INFEASIBLE_SCHEDULE`, `SLOT_NOT_FOUND`, `INVALID_SEED`, `INVALID_TIMELINE_INPUT`); add `SLICE-04` scheduler, timeline, swapper, and Low-Battery shift DTOs.
2. `packages/food-core/src/scheduler.ts` — Pure domain solver implementing constants, `mulberry32`, wave/shelf-life/dessert gates, `< 200ms` greedy set-cover + incremental local-swap optimizer, Worst-Task-First single-burner timeline serializer, marginal-grocery-delta meal swapper, and Low-Battery `+24h` shifter.
3. `packages/food-core/src/index.ts` — Re-export `./scheduler.js`.
4. `packages/food-core/src/scheduler.test.ts` — Oracle-driven Red-Green TDD unit tests reading `fixtures/SLICE-04/oracle.json` (`absTol = 1e-6`, zero mocks, latency assertion `< 200ms`).

## 2. Exported Signatures

```ts
export const WAVE_A_DAY_INDICES: readonly number[];
export const WAVE_B_DAY_INDICES: readonly number[];
export const DEFAULT_WAVE_A_PREP_DAY = 0;
export const DEFAULT_WAVE_B_PREP_DAY = 3;
export const DEFAULT_WEEKDAY_DAY_INDICES: readonly number[];
export const WEEKDAY_ASSEMBLY_MAX_MIN = 10;
export const WEEKDAY_DISH_COUNT_MAX = 2;
export const DESSERT_KCAL_MIN = 150;
export const DESSERT_KCAL_MAX = 300;
export const DESSERT_PROTEIN_MIN_G = 20;
export const DESSERT_FAT_MAX_G = 6;
export const DESSERT_PREP_MAX_MIN = 5;
export const LOW_BATTERY_ASSEMBLY_MAX_MIN = 5;
export const DINNER_BOREDOM_MAX_EXCLUSIVE = 0.5;
export const DEFAULT_MAX_RESTARTS = 4;
export const DEFAULT_MAX_SWAP_ROUNDS = 4;
export const HEAT_CAPABILITIES: readonly Capability[];
export const DEFAULT_SOLVER_WEIGHTS: CompositeObjectiveWeights;

export function createMulberry32(seed: number): () => number;
export function getWaveForDay(
  dayIndex: number,
  prepDays?: readonly number[],
): Result<{ readonly wave: WaveId; readonly prep_day_index: number }>;
export function isMealSafeOnDay(
  meal: AssemblyMeal,
  dayIndex: number,
  componentsById: ReadonlyMap<string, BatchComponent>,
  prepDays?: readonly number[],
): Result<boolean>;
export function isDessertSlotCompliant(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  userCaps: ReadonlySet<Capability>,
  fxRates?: Readonly<Record<CurrencyCode, number>>,
): Result<boolean>;
export function buildBatchPrepTimeline(input: BatchPrepTimelineInput): Result<BatchPrepTimeline>;
export function generateWeeklyPlan(input: WeeklyPlanInput): Result<WeeklyPlanResult>;
export function rankMealSwapCandidates(input: MealSwapInput): Result<readonly MealSwapCandidate[]>;
export function triggerLowBatteryShift(input: LowBatteryShiftInput): Result<LowBatteryShiftResult>;
```

## 3. Layer & Purity Check

- `packages/food-core` imports ZERO external runtime packages, ZERO `node:*`, ZERO DOM/IndexedDB APIs (`eslint` `no-restricted-imports` + `no-restricted-globals`), and ZERO `Math.random()`.
- `fixtures/SLICE-04/oracle.json` is imported ONLY inside `src/scheduler.test.ts`.
- Solver composes `deriveLoadout`, `evaluateComponentPlayability`, `evaluateMealPlayability`, `simulateScheduleBoredom`, `calculateMealEconomics`, and `evaluatePlanEconomics` rather than duplicating domain rules, with an indexed array accumulator for `< 200ms` inner swap evaluation.

## 4. Ordered TDD Test Cases (1:1 with `SPEC.md`)

1. Constants, `mulberry32` bitstream parity, Wave A/B mapping, shelf-life (`< fridge_life_days`), and no-bake dessert macro/cap gate match `oracle.json`.
2. `weekly_plan_28_case` & `morning_dessert` variant: verifies `28` scheduled slots (`BREAKFAST`, `LUNCH`, `DINNER`, `DESSERT`), `0%` `LOCKED` exclusions, Day `6` poultry exclusion, weekday caps, `all_dinners_under_half === true`, `blocked_count === 0`, dessert bounds + `"MORNING"` timing, seeded determinism, `< 200ms` runtime, and exact score/cost numbers (`absTol = 1e-6`).
3. `weekly_plan_21_case`: verifies `14+7` explicit 3-slot plan omitting breakfasts matches oracle.
4. `single_burner_timeline_cases`: verifies `max_concurrent_heat_lanes <= 1`, Worst-Task-First order, passive simmer interleaving of zero-heat sauces, workaround `+time_delta_min` handling, and 2-burner upgrade speedup.
5. `swapper_case`: verifies pooled marginal grocery delta ranking, tie-breakers, and constraint rejection.
6. `low_battery_cases`: verifies Day `1` `SHIFT_SAFE_24H`, Day `2` `FREEZE_PROMPT`, Day `5` `!freezer_safe` `EXPIRY_WARNING`, and `is_flex` fallback.
7. Validation & infeasibility contracts: `NO_PLAYABLE_MEALS`, `INFEASIBLE_SCHEDULE`, `SLOT_NOT_FOUND`, `INVALID_SEED`, `INVALID_TIMELINE_INPUT`, `UNKNOWN_EQUIPMENT_ID`, and `NON_FINITE_NUMBER`.

## 5. Verification Commands

- `pnpm --filter food-core test src/scheduler.test.ts`
- `pnpm -r typecheck && pnpm -r lint`
- `bash .harness/init.sh`

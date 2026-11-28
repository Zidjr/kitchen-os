# PLAN: SLICE-02 — Boredom Penalty, Circadian Cooldowns & Sensory Contrast Scorer

## 1. Scope & Exact File Manifest

Files to create or modify (no edits outside these paths during implementation):

1. `packages/food-core/src/types.ts` — Additive DTO updates: optional `primary_protein?: string` on `BatchComponent` and `AssemblyMeal`; extend `DomainErrorCode` with `'INVALID_DAY_INDEX' | 'INVALID_FEATURE_VALUE' | 'DUPLICATE_SLOT_ASSIGNMENT'`; add `BoredomFeatureKey`, `MealHistoryEntry`, `CooldownViolationType`, `CooldownViolation`, `BoredomFeatureBreakdown`, `BoredomEvaluation`, `ScheduledMealEntry`, `ScheduleBoredomSummary`.
2. `packages/food-core/src/boredom.ts` — Pure domain solver implementing constants + `resolvePrimaryProtein`, `toMealHistoryEntry`, `evaluateMealBoredom`, `rankBoredomCandidates`, `simulateScheduleBoredom`.
3. `packages/food-core/src/index.ts` — Re-export `./boredom.js`.
4. `packages/food-core/src/boredom.test.ts` — Oracle-driven Red-Green TDD unit tests reading `fixtures/SLICE-02/oracle.json` + validation edge-case tests (`absTol = 1e-6`).

## 2. Exported Signatures

```ts
export const BOREDOM_WINDOW_DAYS = 14;
export const DINNER_EXACT_COOLDOWN_DAYS = 10;
export const SENSORY_CONTRAST_THRESHOLD = 3;
export const SENSORY_COMPLEXITY_BONUS = 0.15;

export const CIRCADIAN_SLOT_MULTIPLIERS: Readonly<Record<MealSlot, number>>;
export const BOREDOM_FEATURE_PARAMS: Readonly<
  Record<BoredomFeatureKey, { readonly weight: number; readonly tau_days: number }>
>;

export function resolvePrimaryProtein(
  meal: AssemblyMeal,
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<string | null>;

export function toMealHistoryEntry(
  meal: AssemblyMeal,
  dayIndex: number,
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<MealHistoryEntry>;

export function evaluateMealBoredom(
  candidate: AssemblyMeal,
  dayIndex: number,
  history: readonly MealHistoryEntry[],
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<BoredomEvaluation>;

export function rankBoredomCandidates(
  candidates: readonly AssemblyMeal[],
  dayIndex: number,
  history: readonly MealHistoryEntry[],
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<readonly BoredomEvaluation[]>;

export function simulateScheduleBoredom(
  entries: readonly ScheduledMealEntry[],
  initialHistory?: readonly MealHistoryEntry[],
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<ScheduleBoredomSummary>;
```

## 3. Layer & Purity Check

- `packages/food-core` imports ZERO external runtime packages, ZERO `node:*`, ZERO DOM/IndexedDB APIs (`eslint` `no-restricted-imports` + `no-restricted-globals` enforced).
- `fixtures/SLICE-02/oracle.json` is imported ONLY inside `src/boredom.test.ts`.
- Helper functions in `boredom.ts` keep validation, decay accumulation, cooldown detection, and sorting clean, small, and single-purpose with zero duplicated logic.

## 4. Ordered TDD Test Cases (1:1 with `SPEC.md`)

1. Mathematical constants verify exact parity with `oracle.json.constants` and `docs/ARCHITECTURE.md` §3.
2. `benchmark_monolithic_5day`: `simulateScheduleBoredom` matches every day's `raw_penalty` (Day 3 `~2.896`, Day 5 `~4.408`), feature breakdown, `blocked_count === 4`, `all_dinners_under_half === false`.
3. `benchmark_component_prep_7day`: `simulateScheduleBoredom` resolves `"chicken"` across `comp_chicken_wave_a` -> `comp_chicken_wave_b`, matches Day 3–7 `primary_protein` penalty `[0.194254, 0.258956]` (`[0.19, 0.26]`), keeps every dinner `< 0.50` (`max_dinner_total_penalty === 0.112619`), `blocked_count === 0`.
4. `circadian_slot_cases`: verifies `0.35 / 0.50 / 0.85 / 1.00` scaling, `-0.15` signed sensory bonus when `sensory_contrasts_count >= 3`, and confirms `BREAKFAST` and `DESSERT` allow daily flavor repeats while `LUNCH` and `DINNER` block them.
5. `cooldown_and_window_cases`: verifies `d = 9` dinner exact repeat blocked vs `d = 10` allowed; `d = 14` decay included vs `d = 15` excluded; cross-slot savory flavor repeat blocked at `d = 0` (`LUNCH` -> `DINNER` same day, case-insensitive) and `d = 1` (next day), allowed at `d = 2` and ignored by `DESSERT`; also confirms unsorted `entries` in `simulateScheduleBoredom` still step in canonical chronological order and future history days (`h.day_index > dayIndex`) do not leak into trailing `d = 1..14` scores.
6. `protein_resolution_cases`: verifies `null` protein dishes never match `null === null`, and omitted `meal.primary_protein` falls back to `comp.id` when `comp.primary_protein` is unset.
7. `ranking_case`: verifies `rankBoredomCandidates` puts unblocked `-0.15` < `-0.0216` < `0.0` ahead of blocked flavor repeat `+0.3527` (and tie-breaks by `meal_id` asc).
8. Validation & error handling: negative/float `day_index` -> `INVALID_DAY_INDEX`, NaN/Infinity `sensory_contrasts_count` -> `NON_FINITE_NUMBER`, negative `sensory_contrasts_count` or blank `id`/`flavor_profile`/`texture_class`/`primary_protein` -> `INVALID_FEATURE_VALUE`, missing `component_id`/`sauce_id` when `componentsById` supplied -> `UNKNOWN_COMPONENT_ID`, duplicate `(day_index, slot)` in `simulateScheduleBoredom` -> `DUPLICATE_SLOT_ASSIGNMENT`.

## 5. Verification Commands

- `pnpm --filter food-core test src/boredom.test.ts`
- `pnpm -r typecheck && pnpm -r lint`
- `bash .harness/init.sh`

# SPEC: SLICE-02 Boredom Penalty, Circadian Cooldowns & Sensory Contrast Scorer

- **Status:** Approved
- **Target Packages:** `packages/food-core`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-02"`

## 1. Outcome & Rationale

Deterministically scores meal repetition boredom $B(c, t, m)$ across a trailing 14-day eating history, enforces circadian slot multipliers ($\alpha_m$), blocks hard repeat cooldown violations (exact dinner repeats within `< 10` days and savory main-meal consecutive/same-day flavor repeats), rewards multi-sensory dishes (`sensory_contrasts_count >= 3`) with a `-0.15` complexity bonus, and verifies the 93% Day-3 monotony reduction of Two-Wave Component Prep relative to monolithic meal prep.

## 2. Data Contracts & DTOs (`packages/food-core/src/types.ts`)

Additive-only extensions preserving full backwards compatibility with `SLICE-01`:

- `BatchComponent` & `AssemblyMeal`: add optional `readonly primary_protein?: string` (approved additive change; falls back to first `PROTEIN`-role component when resolved via `componentsById`).
- `BoredomFeatureKey`: `'recipe_id' | 'flavor_profile' | 'texture_class' | 'primary_protein' | 'temp_class'`
- `MealHistoryEntry`: `{ day_index: number; slot: MealSlot; meal_id: string; flavor_profile: string; texture_class: string; temp_class: TempClass; primary_protein?: string }`
- `CooldownViolationType`: `'DINNER_EXACT_REPEAT' | 'FLAVOR_CONSECUTIVE_REPEAT'`
- `CooldownViolation`: `{ type: CooldownViolationType; meal_id: string; flavor_profile?: string; conflicting_day_index: number; conflicting_slot: MealSlot; days_since: number; min_required_gap_days: number }`
- `BoredomFeatureBreakdown`: `Readonly<Record<BoredomFeatureKey, number>>`
- `BoredomEvaluation`: `{ meal_id: string; day_index: number; slot: MealSlot; alpha_m: number; raw_penalty: number; sensory_bonus: number; total_penalty: number; feature_contributions: BoredomFeatureBreakdown; cooldown_violations: readonly CooldownViolation[]; blocked: boolean; meets_sensory_complexity_target: boolean }`
- `ScheduledMealEntry`: `{ day_index: number; meal: AssemblyMeal }`
- `ScheduleBoredomSummary`: `{ evaluations: readonly BoredomEvaluation[]; max_dinner_raw_penalty: number; max_dinner_total_penalty: number; max_total_penalty: number; blocked_count: number; all_dinners_under_half: boolean }`
- `DomainErrorCode`: extend with `'INVALID_DAY_INDEX' | 'INVALID_FEATURE_VALUE' | 'DUPLICATE_SLOT_ASSIGNMENT'`.

## 3. Hard Invariants

- **Purity:** `packages/food-core` remains 100% pure, deterministic TypeScript (zero DOM, I/O, DB, or `Math.random()`).
- **Constants (`docs/ARCHITECTURE.md` §3):**
  - `BOREDOM_WINDOW_DAYS = 14`
  - `DINNER_EXACT_COOLDOWN_DAYS = 10`
  - `SENSORY_CONTRAST_THRESHOLD = 3`
  - `SENSORY_COMPLEXITY_BONUS = 0.15`
  - `CIRCADIAN_SLOT_MULTIPLIERS`: `BREAKFAST: 0.35`, `DESSERT: 0.50`, `LUNCH: 0.85`, `DINNER: 1.00`.
  - `BOREDOM_FEATURE_PARAMS`: `recipe_id (1.00, 5.0d)`, `flavor_profile (0.75, 2.5d)`, `texture_class (0.35, 1.5d)`, `primary_protein (0.25, 1.5d)`, `temp_class (0.20, 1.0d)`.
- **Same-Slot 14-Day Decay Equation:** For candidate $c$ on day $t$ in slot $m = c.\text{slot}$, include history entries $h$ with $h.\text{slot} === m$ and $1 \le t - h.\text{day\_index} \le 14$:
  $$\text{raw\_penalty} = \sum_{h} \alpha_m \sum_{k \in K} w_k \cdot \mathbb{I}(c_k = h_k) \cdot e^{-(t - h.\text{day\_index}) / \tau_k}$$
  - String feature normalization for comparison: `flavor_profile`, `texture_class`, and resolved `primary_protein` are compared trimmed and lowercased (`trim().toLowerCase()`); `recipe_id` and `temp_class` compare strictly exact.
  - **Null Protein Non-Match:** If either candidate or history entry resolves `primary_protein === null` (e.g., grain/no-protein plate), `primary_protein` contributes `0` (never matches `null === null`).
- **Protein Resolution Rule (`resolvePrimaryProtein`):**
  1. If `meal.primary_protein !== undefined`, validate non-empty trimmed string and return trimmed lowercase.
  2. Otherwise, if `componentsById` is supplied, validate every ID in `meal.component_ids` and optional `meal.sauce_id` exists (`UNKNOWN_COMPONENT_ID` if missing), then pick the first `BatchComponent` in `meal.component_ids` order with `role === 'PROTEIN'`, returning `(comp.primary_protein?.trim() || comp.id).toLowerCase()`.
  3. Otherwise return `null`.
- **Sensory Complexity Bonus:** `sensory_bonus = sensory_contrasts_count >= 3 ? -0.15 : 0`. `total_penalty = raw_penalty + sensory_bonus` (signed, NOT clamped at `0`, so high-contrast novel meals score `-0.15` and `raw_penalty` separately exposes the base decay score `[0.194, 0.259]` / `2.896`).
- **Hard Cooldowns:**
  - `DINNER_EXACT_REPEAT`: When `candidate.slot === 'DINNER'`, block any `h` with `h.slot === 'DINNER'`, `h.meal_id === candidate.id`, and `1 <= t - h.day_index <= 9` (`d >= 10` is allowed; `min_required_gap_days = 10`).
  - `FLAVOR_CONSECUTIVE_REPEAT`: When `candidate.slot` is `'LUNCH' | 'DINNER'`, block any `h` with `h.slot` in `('LUNCH' | 'DINNER')`, matching normalized `flavor_profile`, and either `t - h.day_index === 1` OR (`h.day_index === t && h.slot !== candidate.slot`) (`d >= 2` is allowed; `min_required_gap_days = 2`). `BREAKFAST` and `DESSERT` never trigger flavor cooldown blocks.
  - Cooldown violations sort deterministically by `conflicting_day_index` desc, `conflicting_slot` order (`BREAKFAST < LUNCH < DINNER < DESSERT`), `type` asc.
- **Candidate Ranking (`rankBoredomCandidates`):** Sort non-blocked (`blocked === false`) before blocked, then `total_penalty` asc, then `meal_id` asc (UTF-16 code unit order).

## 4. Explicit Non-Goals & Do-Not-Touch Boundaries

- Do NOT modify `SLICE-01` behavior or files (`src/equipment.ts`, `fixtures/SLICE-01/**`, `specs/SLICE-01/**`).
- Do NOT implement package waste / Egypt EGP economics (`SLICE-03`) or two-wave scheduling / Low-Battery shifter (`SLICE-04`).
- Do NOT modify `fixtures/**` after creation.

## 5. Edge Cases & Failure Modes

| Case                    | Input Condition                                                      | Required Behavior                                                    |
| :---------------------- | :------------------------------------------------------------------- | :------------------------------------------------------------------- |
| Invalid Day Index       | Negative or non-integer `dayIndex` / `h.day_index`                   | Return `Err('INVALID_DAY_INDEX')`                                    |
| Invalid Contrast Count  | Non-finite `sensory_contrasts_count`                                 | Return `Err('NON_FINITE_NUMBER')`                                    |
| Negative Contrast Count | Negative `sensory_contrasts_count < 0`                               | Return `Err('INVALID_FEATURE_VALUE')`                                |
| Blank Required Feature  | Empty/whitespace `id`, `flavor_profile`, `texture_class`, `primary_protein` | Return `Err('INVALID_FEATURE_VALUE')`                          |
| Unknown Component       | `componentsById` passed and meal references missing `component_id` or `sauce_id` | Return `Err('UNKNOWN_COMPONENT_ID')`                     |
| Duplicate Plan Slot     | Two entries in `simulateScheduleBoredom` share `(day_index, slot)`   | Return `Err('DUPLICATE_SLOT_ASSIGNMENT')`                            |
| Empty History / Window  | `history` empty or `t - h.day_index > 14` or `h.day_index > t`       | `raw_penalty === 0`, zero cooldown violations                        |
| Null Protein Dishes     | Both candidate and history omit protein                              | `primary_protein` contribution is `0` (`null !== null`)              |

## 6. Testable Acceptance Criteria

- **AC-1:** Given `fixtures/SLICE-02/oracle.json`, `evaluateMealBoredom`, `toMealHistoryEntry`, `rankBoredomCandidates`, and `simulateScheduleBoredom` match every golden numeric expectation within `absTol = 1e-6` and exact violation/sort order.
- **AC-2:** 5-day monolithic prep hits `raw_penalty` ~`2.896` (~`2.90`) on Day 3 and `~4.408` on Day 5 with `blocked_count === 4`; 7-day single-chicken Component Prep stays in `[0.194, 0.259]` on `primary_protein` contribution (`[0.19, 0.26]` Days 3–6 raw), `total_penalty < 0.50` across all 7 days, and `blocked_count === 0`.
- **AC-3:** All malformed/degenerate inputs in Section 5 return typed `Err(...)` without throwing.
- **AC-4:** Perturbing `DINNER_EXACT_COOLDOWN_DAYS`, `FLAVOR_CONSECUTIVE_REPEAT`, or `SENSORY_COMPLEXITY_BONUS` in a fault-injection check turns `src/boredom.test.ts` red.

## 7. Verification Commands

- `pnpm --filter food-core test src/boredom.test.ts`
- `pnpm -r typecheck && pnpm -r lint`

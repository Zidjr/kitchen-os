# PLAN: SLICE-03 — Regional Protein Economics, Macro Calculator & Discrete Package Waste

## 1. Scope & Exact File Manifest

Files to create or modify (no edits outside these paths during implementation):

1. `packages/food-core/src/types.ts` — Additive DTO updates: optional `ingredient_usages?: readonly IngredientUsage[]` on `BatchComponent` and `finisher_usages?: readonly IngredientUsage[]` on `AssemblyMeal`; extend `DomainErrorCode` with `'UNKNOWN_INGREDIENT_ID' | 'INVALID_INGREDIENT_SPEC' | 'INVALID_QUANTITY' | 'INVALID_FX_RATE' | 'INVALID_PROFILE_TARGET'`; add `CurrencyCode`, `ShelfType`, `ShoppingAisle`, `IngredientUsage`, `Ingredient`, `UserProfile`, `IngredientProteinEconomics`, `IngredientTotalUsage`, `MealEconomicsEvaluation`, `DailyEconomicsSummary`, `ShoppingListItem`, `PlanEconomicsInput`, `PlanEconomicsSummary`.
2. `packages/food-core/src/economics.ts` — Pure domain solver implementing constants, Nov-2026 Egypt bilingual staple catalog, and `evaluateIngredientProteinEconomics`, `computeMonthlySingleProteinCost`, `calculateMealEconomics`, `evaluatePlanEconomics`.
3. `packages/food-core/src/index.ts` — Re-export `./economics.js`.
4. `packages/food-core/src/economics.test.ts` — Oracle-driven Red-Green TDD unit tests reading `fixtures/SLICE-03/oracle.json` + validation edge-case tests (`absTol = 1e-6`).

## 2. Exported Signatures

```ts
export const DEFAULT_TOLERANCE_G = 10;
export const STANDARD_PROTEIN_PORTION_G = 30;
export const AISLE_ORDER: readonly ShoppingAisle[];
export const DEFAULT_FX_RATES_TO_EGP: Readonly<Record<CurrencyCode, number>>;
export const EGYPT_NOV_2026_STAPLE_CATALOG: Readonly<Record<string, Ingredient>>;

export function evaluateIngredientProteinEconomics(
  ingredient: Ingredient,
  targetCurrency?: CurrencyCode,
  fxRates?: Readonly<Record<CurrencyCode, number>>,
): Result<IngredientProteinEconomics>;

export function computeMonthlySingleProteinCost(
  ingredient: Ingredient,
  dailyProteinTargetG: number,
  days?: number,
  targetCurrency?: CurrencyCode,
  fxRates?: Readonly<Record<CurrencyCode, number>>,
): Result<number>;

export function calculateMealEconomics(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  targetCurrency?: CurrencyCode,
  fxRates?: Readonly<Record<CurrencyCode, number>>,
): Result<MealEconomicsEvaluation>;

export function evaluatePlanEconomics(
  input: PlanEconomicsInput,
): Result<PlanEconomicsSummary>;
```

## 3. Layer & Purity Check

- `packages/food-core` imports ZERO external runtime packages, ZERO `node:*`, ZERO DOM/IndexedDB APIs (`eslint` `no-restricted-imports` + `no-restricted-globals` enforced).
- `fixtures/SLICE-03/oracle.json` is imported ONLY inside `src/economics.test.ts`.
- Validation, currency conversion, per-meal aggregation, two-sided pack snapping, and shopping-list generation live in clean, single-purpose helpers without duplicated logic or adjacent file modifications.

## 4. Ordered TDD Test Cases (1:1 with `SPEC.md`)

1. Mathematical constants, aisle ordering, and default FX table match `oracle.json.constants`.
2. `egypt_nov_2026_staples`: verifies `EGYPT_NOV_2026_STAPLE_CATALOG` bilingual entries, `cost_per_30g_protein`, `fat_per_30g_protein_g`, `kcal_per_30g_protein`, `3,726.666667 EGP` 30-day `130g/day` `baneh`-only baseline, `Quraish` vs `Greek yogurt`, and `null` protein ratios for zero-protein olive oil (`absTol = 1e-6`).
3. `portfolio_2day_case`: verifies per-meal & daily macros/costs (`Day 0` & `Day 1`), aisle-grouped shopping list order, `raw_waste_g = 1550`, `adjusted_waste_g = 1300`, `tolerance_waste_saved_g = 250`, `waste_avoided_g = 5750`, and `all_perishables_overlap_ok === true`.
4. `portfolio_2day_case` Pre-Shop Cross-Off & tolerance toggle: verifies `already_have_ingredient_ids` keeps `total_consumed_cost` unchanged (`275.452 EGP`) while dropping `grocery_purchase_cost` (`713.51 -> 355.01 EGP`, flipping `within_budget: false -> true`), and verifies `apply_tolerance: false` disables snapping (`adjusted_waste_g === raw_waste_g`).
5. `waste_and_overlap_cases`: verifies downward whole-pack snap (`265g / 2 uses -> 1 pack, -15g`), upward pack fill (`235g / 2 uses -> 250g, +15g`), zero-pack floor guard (`15g / 2 uses -> 1 pack`), single-use non-exact failure (`flagged_single_use_perishable_ids = ['ing_quraish_tub']`), exact single-pack pass (`250g -> overlap_ok = true`), same-meal duplicate ingredient consolidation (`meal_use_count === 1`), and negative protein deficit / positive fat excess daily reporting.
6. `currency_cases`: verifies mixed `EGP` + `USD` baskets in `USD` (default FX) and `EUR` (custom caller FX override).
7. Validation & error handling: verifies typed `Err(...)` for `UNKNOWN_COMPONENT_ID`, `UNKNOWN_INGREDIENT_ID`, `INVALID_INGREDIENT_SPEC`, `INVALID_QUANTITY`, `INVALID_FX_RATE`, `INVALID_PROFILE_TARGET`, `INVALID_DAY_INDEX`, `DUPLICATE_SLOT_ASSIGNMENT`, and `NON_FINITE_NUMBER`.

## 5. Verification Commands

- `pnpm --filter food-core test src/economics.test.ts`
- `pnpm -r typecheck && pnpm -r lint`
- `bash .harness/init.sh`

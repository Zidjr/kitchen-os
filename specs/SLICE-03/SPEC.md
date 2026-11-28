# SPEC: SLICE-03 Regional Protein Economics, Macro Calculator & Discrete Package Waste

- **Status:** Approved
- **Target Packages:** `packages/food-core`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-03"`

## 1. Outcome & Rationale

Deterministically evaluates regional protein economics (November 2026 Egypt/MENA baseline in `EGP`, configurable to `USD`/`EUR` via explicit FX tables), per-meal and daily macro/cost accumulation over Two-Wave `BatchComponent` BOMs and `AssemblyMeal` finishers, discrete retail package waste $W(P)$ with two-sided `±10g` per-use realism snapping, Pre-Shop Cross-Off checkout vs consumed accounting, and $\ge 2$-meal perishable overlap verification for aisle-grouped shopping lists.

## 2. Data Contracts & DTOs (`packages/food-core/src/types.ts`)

Additive-only extensions preserving backwards compatibility with `SLICE-01` and `SLICE-02`:

- `CurrencyCode`: `'EGP' | 'USD' | 'EUR'`
- `ShelfType`: `'PERISHABLE' | 'STABLE'`
- `ShoppingAisle`: `'PRODUCE' | 'DAIRY_AND_EGGS' | 'MEAT_POULTRY_FISH' | 'PANTRY_DRY_GOODS' | 'SPICES_AND_OILS'`
- `IngredientUsage`: `{ ingredient_id: string; grams_per_serving: number }`
- `BatchComponent` & `AssemblyMeal`: add optional `readonly ingredient_usages?: readonly IngredientUsage[]` and `readonly finisher_usages?: readonly IngredientUsage[]` respectively.
- `Ingredient`: `{ id, name, name_ar?, shelf_type, aisle, std_pack_g, region_price_per_kg, currency?, protein_100g, fat_100g, kcal_100g, tolerance_g? }`
- `UserProfile`: `{ owned_equipment_ids, daily_protein_floor_g, daily_fat_cap_g, weekly_budget_cap, currency, tolerance_g? }`
- `IngredientProteinEconomics`: `{ ingredient_id, name, name_ar?, currency, price_per_kg, pack_price, protein_per_pack_g, cost_per_30g_protein, fat_per_30g_protein_g, kcal_per_30g_protein }`
- `IngredientTotalUsage`, `MealEconomicsEvaluation`, `DailyEconomicsSummary`, `ShoppingListItem`, `PlanEconomicsInput`, `PlanEconomicsSummary`
- `DomainErrorCode`: extend with `'UNKNOWN_INGREDIENT_ID' | 'INVALID_INGREDIENT_SPEC' | 'INVALID_QUANTITY' | 'INVALID_FX_RATE' | 'INVALID_PROFILE_TARGET'`.

## 3. Hard Invariants

- **Purity:** `packages/food-core` remains 100% pure, deterministic TypeScript (zero DOM, I/O, DB, or `Math.random()`).
- **Constants & Regional Defaults (`docs/PRD.md`, `docs/ARCHITECTURE.md`):**
  - `DEFAULT_TOLERANCE_G = 10`
  - `STANDARD_PROTEIN_PORTION_G = 30`
  - `AISLE_ORDER = ['PRODUCE', 'DAIRY_AND_EGGS', 'MEAT_POULTRY_FISH', 'PANTRY_DRY_GOODS', 'SPICES_AND_OILS']`
  - `DEFAULT_FX_RATES_TO_EGP = { EGP: 1, USD: 50, EUR: 54 }` (amount converted as `from === to ? amount : (amount * fx[from]) / fx[to]`).
  - `EGYPT_NOV_2026_STAPLE_CATALOG`: bilingual (`name` + `name_ar`) verified benchmark entries (`foul_dry`, `lentils_dry`, `quraish_loose`, `quraish_tub`, `tuna_shredded`, `eggs_carton`, `chicken_breast_baneh`, `greek_yogurt`).
- **Per-Meal Consolidated Nutrition & Consumed Value:**
  - Aggregate `ingredient_usages` across every `component_id` in `meal.component_ids`, optional `meal.sauce_id`, and `meal.finisher_usages`, consolidating identical `ingredient_id` occurrences into a single sorted `IngredientTotalUsage` line per meal.
  - Only positive consolidated meal quantities (`grams > EPS`) increment an ingredient's `meal_use_count` (repeated mentions of the same ingredient inside one meal count once).
- **Two-Sided `±10g` Pack Snap & Discrete Package Waste $W(P)$ (`EPS = 1e-9`):**
  - Raw demand $q_i > \text{EPS}$, retail pack size $s_i > 0$, tolerance budget $\Delta_{\max} = \text{apply\_tolerance} ? \text{meal\_use\_count}_i \cdot \text{tol}_i : 0$, where $\text{tol}_i = i.\text{tolerance\_g} ?? \text{profile}.\text{tolerance\_g} ?? 10$:
    - `raw_packs = Math.max(1, Math.ceil((q_i - EPS) / s_i))`
    - `raw_leftover = Math.max(0, raw_packs * s_i - q_i)`
    - **Downward Pack Save (preferred when `floor_packs >= 1`):** if `floor_packs >= 1` and `0 < q_i - floor_packs * s_i <= Δ_max + EPS`, snap to `adjusted_packs = floor_packs`, `adjusted_grams = floor_packs * s_i`, `adjusted_leftover = 0`.
    - **Upward Pack Fill:** else if `raw_leftover > EPS` and `raw_leftover <= Δ_max + EPS`, snap to `adjusted_packs = raw_packs`, `adjusted_grams = raw_packs * s_i`, `adjusted_leftover = 0`.
    - **No Snap:** else keep `adjusted_packs = raw_packs`, `adjusted_grams = q_i`, `adjusted_leftover = raw_leftover`.
  - Only `shelf_type === 'PERISHABLE'` items contribute to `raw_waste_g`, `adjusted_waste_g`, `package_waste_raw_g`, `package_waste_adjusted_g`, `tolerance_waste_saved_g`, `unpooled_package_waste_raw_g`, and `waste_avoided_g = W_unpooled_raw - W_adjusted`.
- **Pre-Shop Cross-Off & Perishable Overlap Rule:**
  - Ingredients in `already_have_ingredient_ids` keep `already_have = true`, `packs_to_buy = 0`, and `estimated_spend = 0`, contributing to `total_consumed_cost` and daily macros while excluded from `grocery_purchase_cost` (`budget_delta = weekly_budget_cap - grocery_purchase_cost`).
  - `perishable_overlap_ok` is `true` for `STABLE` items and `meal_use_count >= 2 || adjusted_waste_g <= EPS` for `PERISHABLE` items.
- **Deterministic Shopping List Ordering:** Sort by `AISLE_ORDER` index asc, then `ingredient_id` asc (UTF-16 code unit order).

## 4. Explicit Non-Goals & Do-Not-Touch Boundaries

- Do NOT modify `SLICE-01` or `SLICE-02` implementation, specs, or fixtures (`equipment.ts`, `boredom.ts`, `fixtures/SLICE-01/**`, `fixtures/SLICE-02/**`).
- Do NOT implement the greedy set-cover scheduler, meal replacement ranker/swapper, or Low-Battery shifter (`SLICE-04`).
- Do NOT emit moralized Health Scores or retailer checkout integrations (`docs/PRD.md` §4).

## 5. Edge Cases & Failure Modes

| Case                         | Input Condition                                                                    | Required Behavior                                                                                                                                     |
| :--------------------------- | :--------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zero-Protein Staple          | Ingredient `protein_100g === 0` (e.g., olive oil)                                  | `cost_per_30g_protein`/ratios return `null`; `computeMonthlySingleProteinCost` returns `Err('INVALID_INGREDIENT_SPEC')` for `dailyProteinTargetG > 0` |
| Invalid Ingredient Spec      | `std_pack_g <= 0`, negative price/macro/tolerance, `P + F > 100`                   | Return `Err('INVALID_INGREDIENT_SPEC')`                                                                                                               |
| Non-Finite Numeric Input     | `NaN` / `Infinity` in macros, prices, quantities, targets, days                    | Return `Err('NON_FINITE_NUMBER')`                                                                                                                     |
| Missing Reference ID         | Missing component (`UNKNOWN_COMPONENT_ID`) or ingredient (`UNKNOWN_INGREDIENT_ID`) | Return matching typed `Err(...)`                                                                                                                      |
| Negative Usage Quantity      | `grams_per_serving < 0` or `dailyProteinTargetG < 0` / `days <= 0`                 | Return `Err('INVALID_QUANTITY')`                                                                                                                      |
| Invalid Profile Target       | Negative `daily_protein_floor_g`, `daily_fat_cap_g`, `weekly_budget_cap`           | Return `Err('INVALID_PROFILE_TARGET')`                                                                                                                |
| Invalid Currency FX Rate     | Currency missing or FX rate `<= 0` / non-finite                                    | Return `Err('INVALID_FX_RATE')`                                                                                                                       |
| Invalid Day / Duplicate Slot | Negative/float `day_index` or duplicate `(day_index, slot)`                        | Return `Err('INVALID_DAY_INDEX' / 'DUPLICATE_SLOT_ASSIGNMENT')`                                                                                       |
| Zero-Pack Snapping Guard     | `q_i = 15g` vs `250g` pack within `±20g` flex                                      | Never snap down to `0` packs (`adjusted_packs = 1`)                                                                                                   |

## 6. Testable Acceptance Criteria

- **AC-1:** Given `fixtures/SLICE-03/oracle.json`, `EGYPT_NOV_2026_STAPLE_CATALOG`, `evaluateIngredientProteinEconomics`, `computeMonthlySingleProteinCost`, `calculateMealEconomics`, and `evaluatePlanEconomics` match every golden figure within `absTol = 1e-6`.
- **AC-2:** Chicken breast (`baneh` at `215 EGP/kg`) single-source `130g/day * 30d` computes to `3726.666667 EGP`, while blended `foul`/`lentils`/`quraish`/`tuna` cuts protein unit cost sharply below Greek yogurt (`66.67 EGP/30g`).
- **AC-3:** `±10g` snap triggers both downward whole-pack savings (`265g` -> `1` pack, `-15g`) and upward tail fills (`235g` -> `250g`, `+15g`), guards against `0`-pack snapping (`15g` -> `1` pack), excludes `STABLE` items from waste metrics, and guarantees `W_adjusted <= W_raw <= W_unpooled_raw`.
- **AC-4:** Same-meal duplicate ingredients consolidate into `meal_use_count === 1`, Pre-Shop Cross-Off separates `grocery_purchase_cost` from `total_consumed_cost`, and single-use non-exact perishables fail `perishable_overlap_ok`.
- **AC-5:** Perturbing `STANDARD_PROTEIN_PORTION_G`, downward snap logic, or `PERISHABLE` waste filtering turns `src/economics.test.ts` red.

## 7. Verification Commands

- `pnpm --filter food-core test src/economics.test.ts`
- `pnpm -r typecheck && pnpm -r lint`
- `bash .harness/init.sh`

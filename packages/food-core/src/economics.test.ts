import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-03/oracle.json" with { type: "json" };
import {
  AISLE_ORDER,
  DEFAULT_FX_RATES_TO_EGP,
  DEFAULT_TOLERANCE_G,
  EGYPT_NOV_2026_STAPLE_CATALOG,
  STANDARD_PROTEIN_PORTION_G,
  calculateMealEconomics,
  computeMonthlySingleProteinCost,
  evaluateIngredientProteinEconomics,
  evaluatePlanEconomics,
  type AssemblyMeal,
  type BatchComponent,
  type CurrencyCode,
  type DailyEconomicsSummary,
  type Ingredient,
  type IngredientProteinEconomics,
  type MealEconomicsEvaluation,
  type PlanEconomicsSummary,
  type ScheduledMealEntry,
  type ShoppingListItem,
  type UserProfile,
} from "./index.js";

const ABS_TOL = 1e-6;

const baseComponents = oracle.portfolio_2day_case.components as readonly BatchComponent[];
const baseComponentsById = new Map<string, BatchComponent>(
  baseComponents.map((component) => [component.id, component]),
);

const stapleIngredients = Object.values(
  oracle.egypt_nov_2026_staples.catalog,
) as readonly Ingredient[];
const extraIngredients = oracle.portfolio_2day_case.extra_ingredients as readonly Ingredient[];
const baseIngredientsById = new Map<string, Ingredient>(
  [...stapleIngredients, ...extraIngredients].map((ingredient) => [ingredient.id, ingredient]),
);

const baseProfile = oracle.portfolio_2day_case.profile as UserProfile;

function expectClose(actual: number, expected: number, label: string): void {
  expect(
    Math.abs(actual - expected),
    `${label}: expected ${expected}, received ${actual}`,
  ).toBeLessThanOrEqual(ABS_TOL);
}

function expectNullableClose(actual: number | null, expected: number | null, label: string): void {
  if (expected === null) {
    expect(actual, `${label}: expected null`).toBeNull();
    return;
  }
  expect(actual, `${label}: expected number`).not.toBeNull();
  expectClose(actual as number, expected, label);
}

function expectIngredientEconMatches(
  actual: IngredientProteinEconomics,
  expected: IngredientProteinEconomics,
): void {
  expect(actual.ingredient_id).toBe(expected.ingredient_id);
  expect(actual.name).toBe(expected.name);
  expect(actual.name_ar).toBe(expected.name_ar);
  expect(actual.currency).toBe(expected.currency);
  expectClose(actual.price_per_kg, expected.price_per_kg, `${expected.ingredient_id}.price_per_kg`);
  expectClose(actual.pack_price, expected.pack_price, `${expected.ingredient_id}.pack_price`);
  expectClose(
    actual.protein_per_pack_g,
    expected.protein_per_pack_g,
    `${expected.ingredient_id}.protein_per_pack_g`,
  );
  expectNullableClose(
    actual.cost_per_30g_protein,
    expected.cost_per_30g_protein,
    `${expected.ingredient_id}.cost_per_30g_protein`,
  );
  expectNullableClose(
    actual.fat_per_30g_protein_g,
    expected.fat_per_30g_protein_g,
    `${expected.ingredient_id}.fat_per_30g_protein_g`,
  );
  expectNullableClose(
    actual.kcal_per_30g_protein,
    expected.kcal_per_30g_protein,
    `${expected.ingredient_id}.kcal_per_30g_protein`,
  );
}

function expectMealEvalMatches(
  actual: MealEconomicsEvaluation,
  expected: MealEconomicsEvaluation,
): void {
  expect(actual.meal_id).toBe(expected.meal_id);
  expect(actual.slot).toBe(expected.slot);
  expect(actual.currency).toBe(expected.currency);
  expectClose(actual.protein_g, expected.protein_g, `${expected.meal_id}.protein_g`);
  expectClose(actual.fat_g, expected.fat_g, `${expected.meal_id}.fat_g`);
  expectClose(actual.kcal, expected.kcal, `${expected.meal_id}.kcal`);
  expectClose(actual.consumed_cost, expected.consumed_cost, `${expected.meal_id}.consumed_cost`);
  expect(actual.ingredients.length).toBe(expected.ingredients.length);
  for (let i = 0; i < expected.ingredients.length; i += 1) {
    const aIng = actual.ingredients[i]!;
    const eIng = expected.ingredients[i]!;
    expect(aIng.ingredient_id).toBe(eIng.ingredient_id);
    expectClose(aIng.grams, eIng.grams, `${expected.meal_id}.${eIng.ingredient_id}.grams`);
    expectClose(
      aIng.consumed_cost,
      eIng.consumed_cost,
      `${expected.meal_id}.${eIng.ingredient_id}.cost`,
    );
  }
}

function expectDailyMatches(actual: DailyEconomicsSummary, expected: DailyEconomicsSummary): void {
  expect(actual.day_index).toBe(expected.day_index);
  expect(actual.meal_count).toBe(expected.meal_count);
  expectClose(actual.protein_g, expected.protein_g, `day${expected.day_index}.protein_g`);
  expectClose(actual.fat_g, expected.fat_g, `day${expected.day_index}.fat_g`);
  expectClose(actual.kcal, expected.kcal, `day${expected.day_index}.kcal`);
  expectClose(
    actual.consumed_cost,
    expected.consumed_cost,
    `day${expected.day_index}.consumed_cost`,
  );
  expect(actual.meets_protein_floor).toBe(expected.meets_protein_floor);
  expect(actual.within_fat_cap).toBe(expected.within_fat_cap);
  expectClose(
    actual.protein_deficit_g,
    expected.protein_deficit_g,
    `day${expected.day_index}.protein_deficit_g`,
  );
  expectClose(actual.fat_excess_g, expected.fat_excess_g, `day${expected.day_index}.fat_excess_g`);
  expect(actual.meals.length).toBe(expected.meals.length);
  for (let i = 0; i < expected.meals.length; i += 1) {
    expectMealEvalMatches(actual.meals[i]!, expected.meals[i]!);
  }
}

function expectShoppingItemMatches(actual: ShoppingListItem, expected: ShoppingListItem): void {
  expect(actual.ingredient_id).toBe(expected.ingredient_id);
  expect(actual.name).toBe(expected.name);
  expect(actual.name_ar).toBe(expected.name_ar);
  expect(actual.aisle).toBe(expected.aisle);
  expect(actual.shelf_type).toBe(expected.shelf_type);
  expect(actual.currency).toBe(expected.currency);
  expectClose(actual.std_pack_g, expected.std_pack_g, `${expected.ingredient_id}.std_pack_g`);
  expectClose(actual.pack_price, expected.pack_price, `${expected.ingredient_id}.pack_price`);
  expectClose(
    actual.total_raw_grams,
    expected.total_raw_grams,
    `${expected.ingredient_id}.total_raw_grams`,
  );
  expectClose(
    actual.adjusted_grams,
    expected.adjusted_grams,
    `${expected.ingredient_id}.adjusted_grams`,
  );
  expectClose(
    actual.tolerance_delta_g,
    expected.tolerance_delta_g,
    `${expected.ingredient_id}.tolerance_delta_g`,
  );
  expect(actual.meal_use_count).toBe(expected.meal_use_count);
  expect(actual.raw_packs).toBe(expected.raw_packs);
  expect(actual.adjusted_packs).toBe(expected.adjusted_packs);
  expect(actual.already_have).toBe(expected.already_have);
  expect(actual.packs_to_buy).toBe(expected.packs_to_buy);
  expectClose(
    actual.raw_leftover_g,
    expected.raw_leftover_g,
    `${expected.ingredient_id}.raw_leftover_g`,
  );
  expectClose(
    actual.adjusted_leftover_g,
    expected.adjusted_leftover_g,
    `${expected.ingredient_id}.adjusted_leftover_g`,
  );
  expectClose(actual.raw_waste_g, expected.raw_waste_g, `${expected.ingredient_id}.raw_waste_g`);
  expectClose(
    actual.adjusted_waste_g,
    expected.adjusted_waste_g,
    `${expected.ingredient_id}.adjusted_waste_g`,
  );
  expectClose(
    actual.tolerance_waste_saved_g,
    expected.tolerance_waste_saved_g,
    `${expected.ingredient_id}.tolerance_waste_saved_g`,
  );
  expectClose(
    actual.unpooled_raw_waste_g,
    expected.unpooled_raw_waste_g,
    `${expected.ingredient_id}.unpooled_raw_waste_g`,
  );
  expectClose(
    actual.consumed_cost,
    expected.consumed_cost,
    `${expected.ingredient_id}.consumed_cost`,
  );
  expectClose(
    actual.estimated_spend,
    expected.estimated_spend,
    `${expected.ingredient_id}.estimated_spend`,
  );
  expect(actual.perishable_overlap_ok).toBe(expected.perishable_overlap_ok);
}

function expectPlanMatches(actual: PlanEconomicsSummary, expected: PlanEconomicsSummary): void {
  expect(actual.currency).toBe(expected.currency);
  expect(actual.daily_summaries.length).toBe(expected.daily_summaries.length);
  for (let i = 0; i < expected.daily_summaries.length; i += 1) {
    expectDailyMatches(actual.daily_summaries[i]!, expected.daily_summaries[i]!);
  }
  expectClose(actual.total_protein_g, expected.total_protein_g, "plan.total_protein_g");
  expectClose(actual.total_fat_g, expected.total_fat_g, "plan.total_fat_g");
  expectClose(actual.total_kcal, expected.total_kcal, "plan.total_kcal");
  expect(actual.days_meeting_protein_floor).toBe(expected.days_meeting_protein_floor);
  expect(actual.days_within_fat_cap).toBe(expected.days_within_fat_cap);
  expectClose(actual.total_consumed_cost, expected.total_consumed_cost, "plan.total_consumed_cost");
  expectClose(
    actual.grocery_purchase_cost,
    expected.grocery_purchase_cost,
    "plan.grocery_purchase_cost",
  );
  expectClose(actual.weekly_budget_cap, expected.weekly_budget_cap, "plan.weekly_budget_cap");
  expectClose(actual.budget_delta, expected.budget_delta, "plan.budget_delta");
  expect(actual.within_budget).toBe(expected.within_budget);
  expectClose(actual.package_waste_raw_g, expected.package_waste_raw_g, "plan.package_waste_raw_g");
  expectClose(
    actual.package_waste_adjusted_g,
    expected.package_waste_adjusted_g,
    "plan.package_waste_adjusted_g",
  );
  expectClose(
    actual.tolerance_waste_saved_g,
    expected.tolerance_waste_saved_g,
    "plan.tolerance_waste_saved_g",
  );
  expectClose(
    actual.unpooled_package_waste_raw_g,
    expected.unpooled_package_waste_raw_g,
    "plan.unpooled_package_waste_raw_g",
  );
  expectClose(actual.waste_avoided_g, expected.waste_avoided_g, "plan.waste_avoided_g");
  expect(actual.all_perishables_overlap_ok).toBe(expected.all_perishables_overlap_ok);
  expect(actual.flagged_single_use_perishable_ids).toEqual(
    expected.flagged_single_use_perishable_ids,
  );
  expect(actual.shopping_list.length).toBe(expected.shopping_list.length);
  for (let i = 0; i < expected.shopping_list.length; i += 1) {
    expectShoppingItemMatches(actual.shopping_list[i]!, expected.shopping_list[i]!);
  }
}

describe("SLICE-03: Regional Protein Economics, Macro Calculator & Discrete Package Waste", () => {
  it("exports constants, canonical aisle order, and default FX rates matching oracle.json", () => {
    expect(DEFAULT_TOLERANCE_G).toBe(oracle.constants.DEFAULT_TOLERANCE_G);
    expect(STANDARD_PROTEIN_PORTION_G).toBe(oracle.constants.STANDARD_PROTEIN_PORTION_G);
    expect(AISLE_ORDER).toEqual(oracle.constants.AISLE_ORDER);
    expect(DEFAULT_FX_RATES_TO_EGP).toEqual(oracle.constants.DEFAULT_FX_RATES_TO_EGP);
  });

  describe("November 2026 Egypt Staple Protein Economics", () => {
    it("matches verified bilingual Nov-2026 staple evaluations and baneh 30-day ~3,727 EGP baseline", () => {
      const catalogOracle = oracle.egypt_nov_2026_staples.catalog as Record<string, Ingredient>;
      expect(Object.keys(EGYPT_NOV_2026_STAPLE_CATALOG).sort()).toEqual(
        Object.keys(catalogOracle).sort(),
      );

      const expectedEvals = oracle.egypt_nov_2026_staples.evaluations_egp as Record<
        string,
        IngredientProteinEconomics
      >;
      for (const [id, expectedEval] of Object.entries(expectedEvals)) {
        expect(EGYPT_NOV_2026_STAPLE_CATALOG[id]).toEqual(catalogOracle[id]);
        const res = evaluateIngredientProteinEconomics(EGYPT_NOV_2026_STAPLE_CATALOG[id]!);
        expect(res.ok).toBe(true);
        if (!res.ok) return;
        expectIngredientEconMatches(res.value, expectedEval);
      }

      const banehCostRes = computeMonthlySingleProteinCost(
        EGYPT_NOV_2026_STAPLE_CATALOG["ing_chicken_breast_baneh"]!,
        130,
        30,
        "EGP",
      );
      expect(banehCostRes.ok).toBe(true);
      if (banehCostRes.ok) {
        expectClose(
          banehCostRes.value,
          oracle.egypt_nov_2026_staples.baneh_only_130g_protein_30d_cost_egp,
          "baneh_30d_130g_protein",
        );
      }
    });

    it("returns null per-30g-protein metrics for zero-protein oils without throwing", () => {
      const oliveOil = baseIngredientsById.get("ing_olive_oil")!;
      const res = evaluateIngredientProteinEconomics(oliveOil);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expectIngredientEconMatches(
        res.value,
        oracle.egypt_nov_2026_staples.zero_protein_olive_oil_eval as IngredientProteinEconomics,
      );
    });
  });

  describe("2-Day Blended Portfolio, Tolerance Snap & Shopping List", () => {
    it("calculates single-meal BOM macros/costs and full 2-day portfolio economics against oracle", () => {
      const entries = oracle.portfolio_2day_case.entries as readonly ScheduledMealEntry[];
      const expectedFull = oracle.portfolio_2day_case.expected_full as PlanEconomicsSummary;

      const lunchMeal = entries[1]!.meal;
      const singleMealRes = calculateMealEconomics(
        lunchMeal,
        baseComponentsById,
        baseIngredientsById,
        "EGP",
      );
      expect(singleMealRes.ok).toBe(true);
      if (singleMealRes.ok) {
        expectMealEvalMatches(singleMealRes.value, expectedFull.daily_summaries[0]!.meals[1]!);
      }

      const planRes = evaluatePlanEconomics({
        entries,
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(planRes.ok).toBe(true);
      if (!planRes.ok) return;
      expectPlanMatches(planRes.value, expectedFull);
    });

    it("separates Pre-Shop Cross-Off grocery spend from consumed value while keeping macros identical", () => {
      const entries = oracle.portfolio_2day_case.entries as readonly ScheduledMealEntry[];
      const alreadyHaveIds = oracle.portfolio_2day_case
        .already_have_ingredient_ids as readonly string[];

      const crossoffRes = evaluatePlanEconomics({
        entries,
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
        already_have_ingredient_ids: alreadyHaveIds,
      });
      expect(crossoffRes.ok).toBe(true);
      if (!crossoffRes.ok) return;
      expectPlanMatches(
        crossoffRes.value,
        oracle.portfolio_2day_case.expected_with_crossoff as PlanEconomicsSummary,
      );
    });

    it("disables +/-10g pack snapping cleanly when apply_tolerance is false", () => {
      const entries = oracle.portfolio_2day_case.entries as readonly ScheduledMealEntry[];
      const noTolRes = evaluatePlanEconomics({
        entries,
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
        apply_tolerance: false,
      });
      expect(noTolRes.ok).toBe(true);
      if (!noTolRes.ok) return;
      expectPlanMatches(
        noTolRes.value,
        oracle.portfolio_2day_case.expected_without_tolerance as PlanEconomicsSummary,
      );
    });
  });

  describe("Two-Sided Tolerance Boundaries, Perishable Overlap & Daily Limits", () => {
    it("handles downward whole-pack snap, upward pack fill, and zero-pack floor guard", () => {
      const downCase = oracle.waste_and_overlap_cases.downward_pack_save_265g_2uses;
      const downRes = evaluatePlanEconomics({
        entries: downCase.entries as readonly ScheduledMealEntry[],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(downRes.ok).toBe(true);
      if (downRes.ok) {
        expectShoppingItemMatches(
          downRes.value.shopping_list[0]!,
          downCase.expected_item as ShoppingListItem,
        );
      }

      const upCase = oracle.waste_and_overlap_cases.upward_pack_fill_235g_2uses;
      const upRes = evaluatePlanEconomics({
        entries: upCase.entries as readonly ScheduledMealEntry[],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(upRes.ok).toBe(true);
      if (upRes.ok) {
        expectShoppingItemMatches(
          upRes.value.shopping_list[0]!,
          upCase.expected_item as ShoppingListItem,
        );
      }

      const guardCase = oracle.waste_and_overlap_cases.zero_pack_guard_15g_2uses;
      const guardRes = evaluatePlanEconomics({
        entries: guardCase.entries as readonly ScheduledMealEntry[],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(guardRes.ok).toBe(true);
      if (guardRes.ok) {
        expectShoppingItemMatches(
          guardRes.value.shopping_list[0]!,
          guardCase.expected_item as ShoppingListItem,
        );
      }
    });

    it("enforces >=2 meal uses or 0g exact pack waste on perishables and consolidates duplicate uses within one meal", () => {
      const failCase = oracle.waste_and_overlap_cases.single_use_non_exact_fail;
      const failRes = evaluatePlanEconomics({
        entries: failCase.entries as readonly ScheduledMealEntry[],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(failRes.ok).toBe(true);
      if (failRes.ok) {
        expect(failRes.value.all_perishables_overlap_ok).toBe(failCase.all_perishables_overlap_ok);
        expect(failRes.value.flagged_single_use_perishable_ids).toEqual(
          failCase.flagged_single_use_perishable_ids,
        );
        expectShoppingItemMatches(
          failRes.value.shopping_list[0]!,
          failCase.item as ShoppingListItem,
        );
      }

      const passCase = oracle.waste_and_overlap_cases.single_pack_exact_pass;
      const passRes = evaluatePlanEconomics({
        entries: passCase.entries as readonly ScheduledMealEntry[],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(passRes.ok).toBe(true);
      if (passRes.ok) {
        expect(passRes.value.all_perishables_overlap_ok).toBe(passCase.all_perishables_overlap_ok);
        expect(passRes.value.flagged_single_use_perishable_ids).toEqual(
          passCase.flagged_single_use_perishable_ids,
        );
        expectShoppingItemMatches(
          passRes.value.shopping_list[0]!,
          passCase.item as ShoppingListItem,
        );
      }

      const dupCase = oracle.waste_and_overlap_cases.same_meal_duplicate_ingredient_consolidation;
      const dupComp = dupCase.component as BatchComponent;
      const dupMap = new Map(baseComponentsById);
      dupMap.set(dupComp.id, dupComp);
      const dupRes = evaluatePlanEconomics({
        entries: [dupCase.entry as ScheduledMealEntry],
        profile: baseProfile,
        componentsById: dupMap,
        ingredientsById: baseIngredientsById,
      });
      expect(dupRes.ok).toBe(true);
      if (dupRes.ok) {
        expectPlanMatches(dupRes.value, dupCase.expected as PlanEconomicsSummary);
      }
    });

    it("reports protein deficits and fat excesses neutrally when daily limits are missed", () => {
      const defCase = oracle.waste_and_overlap_cases.daily_deficit_and_excess;
      const res = evaluatePlanEconomics({
        entries: defCase.entries as readonly ScheduledMealEntry[],
        profile: defCase.profile as UserProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expectDailyMatches(
          res.value.daily_summaries[0]!,
          defCase.expected_daily as DailyEconomicsSummary,
        );
      }
    });
  });

  describe("Multi-Currency EGP/USD/EUR Conversion", () => {
    it("converts mixed-currency ingredient prices via default and caller-supplied FX tables", () => {
      const usdOat = oracle.currency_cases.usd_oats_ingredient as Ingredient;
      const mixedIngredients = new Map(baseIngredientsById);
      mixedIngredients.set(usdOat.id, usdOat);

      const entries = oracle.currency_cases.mixed_entries as readonly ScheduledMealEntry[];
      const usdRes = evaluatePlanEconomics({
        entries,
        profile: oracle.currency_cases.profile_usd as UserProfile,
        componentsById: baseComponentsById,
        ingredientsById: mixedIngredients,
      });
      expect(usdRes.ok).toBe(true);
      if (usdRes.ok) {
        expectPlanMatches(
          usdRes.value,
          oracle.currency_cases.expected_usd_default_fx as PlanEconomicsSummary,
        );
      }

      const eurRes = evaluatePlanEconomics({
        entries,
        profile: oracle.currency_cases.profile_eur_custom as UserProfile,
        componentsById: baseComponentsById,
        ingredientsById: mixedIngredients,
        fx_rates: oracle.currency_cases.custom_fx,
      });
      expect(eurRes.ok).toBe(true);
      if (eurRes.ok) {
        expectPlanMatches(
          eurRes.value,
          oracle.currency_cases.expected_eur_custom_fx as PlanEconomicsSummary,
        );
      }
    });
  });

  describe("Validation & Error Handling", () => {
    it("rejects missing references, invalid ingredients, negative quantities, bad FX rates, bad profile targets, invalid days, and duplicate slots", () => {
      const entries = oracle.portfolio_2day_case.entries as readonly ScheduledMealEntry[];
      const quraish = EGYPT_NOV_2026_STAPLE_CATALOG["ing_quraish_tub"]!;
      const oliveOil = baseIngredientsById.get("ing_olive_oil")!;

      const badComponentMeal: AssemblyMeal = {
        ...(entries[1]!.meal as AssemblyMeal),
        component_ids: ["comp_nonexistent"],
      };
      const missingComp = calculateMealEconomics(
        badComponentMeal,
        baseComponentsById,
        baseIngredientsById,
      );
      expect(missingComp.ok).toBe(false);
      if (!missingComp.ok) expect(missingComp.error.code).toBe("UNKNOWN_COMPONENT_ID");

      const badIngredientMeal: AssemblyMeal = {
        ...(entries[0]!.meal as AssemblyMeal),
        finisher_usages: [{ ingredient_id: "ing_missing", grams_per_serving: 100 }],
      };
      const missingIng = calculateMealEconomics(
        badIngredientMeal,
        baseComponentsById,
        baseIngredientsById,
      );
      expect(missingIng.ok).toBe(false);
      if (!missingIng.ok) expect(missingIng.error.code).toBe("UNKNOWN_INGREDIENT_ID");

      const badUsageMeal: AssemblyMeal = {
        ...(entries[0]!.meal as AssemblyMeal),
        finisher_usages: [{ ingredient_id: "ing_quraish_tub", grams_per_serving: -5 }],
      };
      const negUsage = calculateMealEconomics(
        badUsageMeal,
        baseComponentsById,
        baseIngredientsById,
      );
      expect(negUsage.ok).toBe(false);
      if (!negUsage.ok) expect(negUsage.error.code).toBe("INVALID_QUANTITY");

      const nanUsageMeal: AssemblyMeal = {
        ...(entries[0]!.meal as AssemblyMeal),
        finisher_usages: [{ ingredient_id: "ing_quraish_tub", grams_per_serving: Number.NaN }],
      };
      const nanUsage = calculateMealEconomics(
        nanUsageMeal,
        baseComponentsById,
        baseIngredientsById,
      );
      expect(nanUsage.ok).toBe(false);
      if (!nanUsage.ok) expect(nanUsage.error.code).toBe("NON_FINITE_NUMBER");

      const zeroPackIng: Ingredient = { ...quraish, std_pack_g: 0 };
      const badPack = evaluateIngredientProteinEconomics(zeroPackIng);
      expect(badPack.ok).toBe(false);
      if (!badPack.ok) expect(badPack.error.code).toBe("INVALID_INGREDIENT_SPEC");

      const impossibleMacrosIng: Ingredient = { ...quraish, protein_100g: 75, fat_100g: 40 };
      const badMacros = evaluateIngredientProteinEconomics(impossibleMacrosIng);
      expect(badMacros.ok).toBe(false);
      if (!badMacros.ok) expect(badMacros.error.code).toBe("INVALID_INGREDIENT_SPEC");

      const zeroProteinMonthly = computeMonthlySingleProteinCost(oliveOil, 130, 30, "EGP");
      expect(zeroProteinMonthly.ok).toBe(false);
      if (!zeroProteinMonthly.ok)
        expect(zeroProteinMonthly.error.code).toBe("INVALID_INGREDIENT_SPEC");

      const zeroDaysMonthly = computeMonthlySingleProteinCost(quraish, 130, 0, "EGP");
      expect(zeroDaysMonthly.ok).toBe(false);
      if (!zeroDaysMonthly.ok) expect(zeroDaysMonthly.error.code).toBe("INVALID_QUANTITY");

      const badFx = evaluateIngredientProteinEconomics(quraish, "USD", {
        EGP: 1,
        USD: 0,
        EUR: 54,
      });
      expect(badFx.ok).toBe(false);
      if (!badFx.ok) expect(badFx.error.code).toBe("INVALID_FX_RATE");

      const unknownCurrency = evaluateIngredientProteinEconomics(
        quraish,
        "GBP" as unknown as CurrencyCode,
      );
      expect(unknownCurrency.ok).toBe(false);
      if (!unknownCurrency.ok) expect(unknownCurrency.error.code).toBe("INVALID_FX_RATE");

      const badProfile = evaluatePlanEconomics({
        entries,
        profile: { ...baseProfile, daily_protein_floor_g: -10 },
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(badProfile.ok).toBe(false);
      if (!badProfile.ok) expect(badProfile.error.code).toBe("INVALID_PROFILE_TARGET");

      const badDay = evaluatePlanEconomics({
        entries: [{ day_index: -1, meal: entries[0]!.meal }],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(badDay.ok).toBe(false);
      if (!badDay.ok) expect(badDay.error.code).toBe("INVALID_DAY_INDEX");

      const duplicateSlot = evaluatePlanEconomics({
        entries: [entries[0]!, { day_index: 0, meal: entries[0]!.meal }],
        profile: baseProfile,
        componentsById: baseComponentsById,
        ingredientsById: baseIngredientsById,
      });
      expect(duplicateSlot.ok).toBe(false);
      if (!duplicateSlot.ok) expect(duplicateSlot.error.code).toBe("DUPLICATE_SLOT_ASSIGNMENT");
    });
  });
});

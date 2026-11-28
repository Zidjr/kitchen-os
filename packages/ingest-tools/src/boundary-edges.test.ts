import { describe, expect, it } from "vitest";
import { EGYPT_NOV_2026_STAPLE_CATALOG, type RecipeBundle } from "food-core";
import {
  DEFAULT_CONSTRAINED_EQUIPMENT,
  auditRecipeBundleDomain,
  checkMacroChecksum,
  validateRecipeBundleSchema,
} from "./index.js";

function createBaselineSavoryBundle(overrides: Partial<RecipeBundle> = {}): RecipeBundle {
  return {
    bundle_version: "1.0",
    region: "EGYPT_NOV_2026",
    equipment_catalog: DEFAULT_CONSTRAINED_EQUIPMENT,
    ingredients: [
      EGYPT_NOV_2026_STAPLE_CATALOG.ing_chicken_breast_baneh!,
      EGYPT_NOV_2026_STAPLE_CATALOG.ing_lentils_dry!,
      EGYPT_NOV_2026_STAPLE_CATALOG.ing_greek_yogurt!,
    ],
    components: [
      {
        id: "comp_base_sauce",
        name: "Spiced Yogurt Sauce",
        name_ar: "صوص زبادي متبل",
        role: "SAUCE",
        primary_protein: "DAIRY",
        required_caps: ["CHOP_MINCE"],
        accelerator_caps: [],
        workarounds: [],
        active_prep_min: 3,
        passive_cook_min: 0,
        fridge_life_days: 5,
        freezer_safe: false,
        dish_count: 1,
        ingredient_usages: [{ ingredient_id: "ing_greek_yogurt", grams_per_serving: 85 }],
      },
    ],
    meals: [
      {
        id: "meal_baseline_lentil",
        name: "Yogurt Lentil Plate",
        name_ar: "طبق عدس بالزبادي",
        slot: "LUNCH",
        component_ids: [],
        sauce_id: "comp_base_sauce",
        primary_protein: "DAIRY",
        flavor_profile: "CUMIN_GARLIC",
        texture_class: "CREAMY_WARM",
        temp_class: "WARM",
        sensory_contrasts_count: 3,
        assembly_min: 5,
        dish_count: 1,
        no_chop_eligible: true,
        required_caps: [],
        accelerator_caps: [],
        workarounds: [],
        finisher_usages: [{ ingredient_id: "ing_greek_yogurt", grams_per_serving: 85 }],
      },
    ],
    ...overrides,
  };
}

describe("SLICE-06: Boundary & Error-Path Edge Coverage", () => {
  it("enforces conservative fridge_life_days caps (poultry/fish <=3, grains/eggs <=4, sauce <=5)", () => {
    const poultry4d = createBaselineSavoryBundle({
      components: [
        {
          id: "comp_chicken_too_long",
          name: "Chicken 4d",
          name_ar: "دجاج ٤ أيام",
          role: "PROTEIN",
          primary_protein: "CHICKEN",
          required_caps: ["SEAR_SAUTE", "DEEP_PAN"],
          accelerator_caps: [],
          workarounds: [],
          active_prep_min: 5,
          passive_cook_min: 10,
          fridge_life_days: 4,
          freezer_safe: true,
          dish_count: 1,
          ingredient_usages: [
            { ingredient_id: "ing_chicken_breast_baneh", grams_per_serving: 150 },
          ],
        },
      ],
    });
    const resPoultry4d = auditRecipeBundleDomain(poultry4d);
    expect(resPoultry4d.ok).toBe(false);
    if (!resPoultry4d.ok) expect(resPoultry4d.error.code).toBe("INVALID_IMPORT_BUNDLE");

    const meatIngredientEvenNoPrimary = createBaselineSavoryBundle({
      components: [
        {
          id: "comp_meat_ing_4d",
          name: "Perishable Meat 4d",
          name_ar: "لحوم طازجة ٤ أيام",
          role: "PROTEIN",
          required_caps: ["SEAR_SAUTE", "DEEP_PAN"],
          accelerator_caps: [],
          workarounds: [],
          active_prep_min: 5,
          passive_cook_min: 10,
          fridge_life_days: 4,
          freezer_safe: true,
          dish_count: 1,
          ingredient_usages: [
            { ingredient_id: "ing_chicken_breast_baneh", grams_per_serving: 150 },
          ],
        },
      ],
    });
    expect(auditRecipeBundleDomain(meatIngredientEvenNoPrimary).ok).toBe(false);

    const lentil5d = createBaselineSavoryBundle({
      components: [
        {
          id: "comp_lentils_5d",
          name: "Lentils 5d",
          name_ar: "عدس ٥ أيام",
          role: "GRAIN",
          primary_protein: "LENTILS",
          required_caps: ["BOIL_SIMMER", "DEEP_PAN"],
          accelerator_caps: [],
          workarounds: [],
          active_prep_min: 5,
          passive_cook_min: 15,
          fridge_life_days: 5,
          freezer_safe: true,
          dish_count: 1,
          ingredient_usages: [{ ingredient_id: "ing_lentils_dry", grams_per_serving: 65 }],
        },
      ],
    });
    expect(auditRecipeBundleDomain(lentil5d).ok).toBe(false);

    const sauce6d = createBaselineSavoryBundle({
      components: [
        {
          ...createBaselineSavoryBundle().components[0]!,
          fridge_life_days: 6,
        },
      ],
    });
    expect(auditRecipeBundleDomain(sauce6d).ok).toBe(false);
  });

  it("rejects dish_count > 2, sensory_contrasts_count < 3, and effective_assembly_min > 10", () => {
    const base = createBaselineSavoryBundle();
    const baseMeal = base.meals[0]!;

    const tooManyDishes = createBaselineSavoryBundle({
      meals: [{ ...baseMeal, dish_count: 3 }],
    });
    expect(auditRecipeBundleDomain(tooManyDishes).ok).toBe(false);

    const lowSensory = createBaselineSavoryBundle({
      meals: [{ ...baseMeal, sensory_contrasts_count: 2 }],
    });
    expect(auditRecipeBundleDomain(lowSensory).ok).toBe(false);

    const tooSlowDirect = createBaselineSavoryBundle({
      meals: [{ ...baseMeal, assembly_min: 11 }],
    });
    expect(auditRecipeBundleDomain(tooSlowDirect).ok).toBe(false);

    const tooSlowViaWorkaround = createBaselineSavoryBundle({
      meals: [
        {
          ...baseMeal,
          assembly_min: 8,
          required_caps: ["OVEN_BAKE"],
          workarounds: [
            {
              replaces_cap: "OVEN_BAKE",
              alt_caps: ["SEAR_SAUTE", "COVERED_SKILLET"],
              method_note: "Covered pan fallback.",
              method_note_ar: "طاسة بغطاء.",
              time_delta_min: 4,
            },
          ],
        },
      ],
    });
    expect(auditRecipeBundleDomain(tooSlowViaWorkaround).ok).toBe(false);
  });

  it("deduplicates duplicate required_caps and matches alternate workarounds sharing replaces_cap", () => {
    const base = createBaselineSavoryBundle();
    const baseMeal = base.meals[0]!;
    const bundle = createBaselineSavoryBundle({
      meals: [
        {
          ...baseMeal,
          assembly_min: 7,
          required_caps: ["OVEN_BAKE", "OVEN_BAKE"],
          workarounds: [
            {
              replaces_cap: "OVEN_BAKE",
              alt_caps: ["CRISP_AIR_FRY"],
              method_note: "Air fryer crisp.",
              method_note_ar: "قلاية هوائية.",
              time_delta_min: 5,
            },
            {
              replaces_cap: "OVEN_BAKE",
              alt_caps: ["SEAR_SAUTE", "COVERED_SKILLET"],
              method_note: "Covered pan sear.",
              method_note_ar: "طاسة تيفال بغطاء.",
              time_delta_min: 2,
            },
          ],
        },
      ],
    });

    const audit = auditRecipeBundleDomain(bundle);
    expect(audit.ok).toBe(true);
    if (!audit.ok) return;
    expect(audit.value.meal_reports[baseMeal.id]!.status).toBe("WORKAROUND_UNLOCKED");
    expect(audit.value.meal_reports[baseMeal.id]!.effective_assembly_min).toBe(9);
  });

  it("returns INFEASIBLE_SCHEDULE when check_weekly_plan fails on an under-populated bundle", () => {
    const res = auditRecipeBundleDomain(createBaselineSavoryBundle(), {
      check_weekly_plan: true,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INFEASIBLE_SCHEDULE");
  });

  it("handles zero, null-ratio, negative, and non-finite inputs cleanly in checkMacroChecksum and schema", () => {
    const zeroMatch = checkMacroChecksum({
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      reported_kcal: 0,
    });
    expect(zeroMatch.ok).toBe(true);
    if (zeroMatch.ok) {
      expect(zeroMatch.value.deviation_ratio).toBe(0);
      expect(zeroMatch.value.within_tolerance).toBe(true);
    }

    const zeroExpectedPositiveReported = checkMacroChecksum({
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      reported_kcal: 50,
    });
    expect(zeroExpectedPositiveReported.ok).toBe(true);
    if (zeroExpectedPositiveReported.ok) {
      expect(zeroExpectedPositiveReported.value.deviation_ratio).toBeNull();
      expect(zeroExpectedPositiveReported.value.within_tolerance).toBe(false);
    }

    const negCheck = checkMacroChecksum({
      protein_g: -1,
      carbs_g: 10,
      fat_g: 2,
      reported_kcal: 100,
    });
    expect(negCheck.ok).toBe(false);
    if (!negCheck.ok) expect(negCheck.error.code).toBe("INVALID_FEATURE_VALUE");

    const infCheck = checkMacroChecksum({
      protein_g: Number.POSITIVE_INFINITY,
      carbs_g: 10,
      fat_g: 2,
      reported_kcal: 100,
    });
    expect(infCheck.ok).toBe(false);
    if (!infCheck.ok) expect(infCheck.error.code).toBe("NON_FINITE_NUMBER");

    const nanCheck = checkMacroChecksum({
      protein_g: 10,
      carbs_g: 10,
      fat_g: Number.NaN,
      reported_kcal: 100,
    });
    expect(nanCheck.ok).toBe(false);
    if (!nanCheck.ok) expect(nanCheck.error.code).toBe("NON_FINITE_NUMBER");

    const base = createBaselineSavoryBundle();
    const negTol = validateRecipeBundleSchema({
      ...base,
      ingredients: [{ ...base.ingredients[0]!, tolerance_g: -5 }],
    });
    expect(negTol.ok).toBe(false);
    if (!negTol.ok) expect(negTol.error.code).toBe("INVALID_INGREDIENT_SPEC");

    const unknownCompIng = validateRecipeBundleSchema({
      ...base,
      components: [
        {
          ...base.components[0]!,
          ingredient_usages: [{ ingredient_id: "ing_nonexistent_foo", grams_per_serving: 50 }],
        },
      ],
    });
    expect(unknownCompIng.ok).toBe(false);
    if (!unknownCompIng.ok) expect(unknownCompIng.error.code).toBe("INVALID_IMPORT_BUNDLE");
  });
});

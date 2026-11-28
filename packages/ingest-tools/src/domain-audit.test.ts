import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-06/oracle.json" with { type: "json" };
import {
  EGYPT_NOV_2026_STAPLE_CATALOG,
  generateWeeklyPlan,
  type EquipmentItem,
  type RecipeBundle,
  type UserProfile,
} from "food-core";
import {
  DEFAULT_CONSTRAINED_EQUIPMENT,
  DEFAULT_CONSTRAINED_LOADOUT_IDS,
  auditRecipeBundleDomain,
  validateRecipeBundleSchema,
} from "./index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const STARTER_BUNDLE_PATH = resolve(join(__dirname, "../bundles/egypt-starter-bundle.json"));

function loadStarterBundle(): RecipeBundle {
  expect(existsSync(STARTER_BUNDLE_PATH)).toBe(true);
  const raw = JSON.parse(readFileSync(STARTER_BUNDLE_PATH, "utf-8")) as unknown;
  const valid = validateRecipeBundleSchema(raw);
  expect(valid.ok).toBe(true);
  if (!valid.ok) {
    throw new Error(valid.error.message);
  }
  return valid.value;
}

describe("SLICE-06: Domain Audit & 18-Recipe Egypt Starter Library", () => {
  it("exports baseline constrained equipment & loadout IDs matching oracle", () => {
    expect(DEFAULT_CONSTRAINED_LOADOUT_IDS).toEqual(oracle.default_constrained_loadout_ids);
    expect(DEFAULT_CONSTRAINED_EQUIPMENT).toEqual(
      oracle.equipment_catalog as readonly EquipmentItem[],
    );
  });

  it("flags unadapted OVEN_BAKE recipes as LOCKED under baseline loadout", () => {
    const lockedBundle: RecipeBundle = {
      bundle_version: "1.0",
      region: "EGYPT_NOV_2026",
      equipment_catalog: DEFAULT_CONSTRAINED_EQUIPMENT,
      ingredients: [EGYPT_NOV_2026_STAPLE_CATALOG.ing_chicken_breast_baneh!],
      components: [
        {
          id: "comp_oven_only_chicken",
          name: "Oven-Only Chicken",
          name_ar: "دجاج بالفرن فقط",
          role: "PROTEIN",
          primary_protein: "CHICKEN",
          required_caps: ["OVEN_BAKE"],
          accelerator_caps: [],
          workarounds: [],
          active_prep_min: 5,
          passive_cook_min: 20,
          fridge_life_days: 3,
          freezer_safe: true,
          dish_count: 1,
          ingredient_usages: [
            { ingredient_id: "ing_chicken_breast_baneh", grams_per_serving: 150 },
          ],
        },
      ],
      meals: [
        {
          id: "meal_locked_oven",
          name: "Oven Chicken Plate",
          name_ar: "طبق دجاج بالفرن",
          slot: "DINNER",
          component_ids: ["comp_oven_only_chicken"],
          primary_protein: "CHICKEN",
          flavor_profile: "ROAST_HERB",
          texture_class: "ROASTED",
          temp_class: "HOT",
          sensory_contrasts_count: 3,
          assembly_min: 5,
          dish_count: 1,
          no_chop_eligible: true,
          required_caps: [],
          accelerator_caps: [],
          workarounds: [],
          finisher_usages: [],
        },
      ],
    };

    const audit = auditRecipeBundleDomain(lockedBundle);
    expect(audit.ok).toBe(false);
    if (!audit.ok) {
      expect(audit.error.message).toContain("meal_locked_oven");
    }
  });

  it("flags DESSERT recipes exceeding 6g fat, below 20g protein, or using heat", () => {
    const highFatDessert: RecipeBundle = {
      bundle_version: "1.0",
      region: "EGYPT_NOV_2026",
      equipment_catalog: DEFAULT_CONSTRAINED_EQUIPMENT,
      ingredients: [EGYPT_NOV_2026_STAPLE_CATALOG.ing_eggs_carton!],
      components: [],
      meals: [
        {
          id: "meal_bad_fatty_dessert",
          name: "Heavy Custard",
          name_ar: "كاسترد ثقيل",
          slot: "DESSERT",
          component_ids: [],
          primary_protein: "EGGS",
          flavor_profile: "SWEET_EGG",
          texture_class: "CREAMY_COLD",
          temp_class: "COLD",
          sensory_contrasts_count: 3,
          assembly_min: 4,
          dish_count: 1,
          no_chop_eligible: true,
          required_caps: ["REFRIGERATION"],
          accelerator_caps: [],
          workarounds: [],
          finisher_usages: [{ ingredient_id: "ing_eggs_carton", grams_per_serving: 150 }],
        },
      ],
    };

    const audit = auditRecipeBundleDomain(highFatDessert);
    expect(audit.ok).toBe(false);
    if (!audit.ok) {
      expect(audit.error.message).toContain("meal_bad_fatty_dessert");
    }
  });

  it("rejects missing Arabic labels when bilingual check is enabled", () => {
    const noArabic: RecipeBundle = {
      bundle_version: "1.0",
      region: "EGYPT_NOV_2026",
      equipment_catalog: DEFAULT_CONSTRAINED_EQUIPMENT,
      ingredients: [EGYPT_NOV_2026_STAPLE_CATALOG.ing_tuna_shredded!],
      components: [],
      meals: [
        {
          id: "meal_missing_ar",
          name: "Quick Tuna Plate",
          slot: "LUNCH",
          component_ids: [],
          primary_protein: "TUNA",
          flavor_profile: "LEMON_TUNA",
          texture_class: "FLAKY_COLD",
          temp_class: "COLD",
          sensory_contrasts_count: 3,
          assembly_min: 4,
          dish_count: 1,
          no_chop_eligible: true,
          required_caps: [],
          accelerator_caps: [],
          workarounds: [],
          finisher_usages: [{ ingredient_id: "ing_tuna_shredded", grams_per_serving: 140 }],
        },
      ],
    };

    const strictAudit = auditRecipeBundleDomain(noArabic, { require_arabic_copy: true });
    expect(strictAudit.ok).toBe(false);

    const relaxedAudit = auditRecipeBundleDomain(noArabic, { require_arabic_copy: false });
    expect(relaxedAudit.ok).toBe(true);
  });

  it("verifies packages/ingest-tools/bundles/egypt-starter-bundle.json matches frozen SLICE-06 oracle exactly", () => {
    const bundle = loadStarterBundle();
    const audit = auditRecipeBundleDomain(bundle, {
      require_arabic_copy: true,
      check_weekly_plan: true,
    });
    expect(audit.ok).toBe(true);
    if (!audit.ok) return;

    const report = audit.value;
    const expected = oracle.expected_starter_bundle;

    expect(report.ingredient_count).toBe(expected.ingredient_count);
    expect(report.component_count).toBe(expected.component_count);
    expect(report.meal_count).toBe(expected.meal_count);
    expect(report.meal_count).toBeGreaterThanOrEqual(15);
    expect(report.meal_count).toBeLessThanOrEqual(20);
    expect(report.slot_counts).toEqual(expected.slot_counts);
    expect(report.locked_meal_ids).toEqual([]);
    expect(report.missing_arabic_ids).toEqual([]);
    expect([...report.workaround_meal_ids].sort()).toEqual(expected.workaround_meal_ids);
    expect([...report.compliant_dessert_ids].sort()).toEqual(expected.compliant_dessert_ids);
    expect(report.non_compliant_dessert_ids).toEqual([]);
    expect(report.weekly_plan_ok).toBe(true);

    for (const [mealId, expMeal] of Object.entries(expected.meal_economics)) {
      const actualMeal = report.meal_reports[mealId];
      expect(actualMeal).toBeDefined();
      if (!actualMeal) continue;
      expect(actualMeal.slot).toBe(expMeal.slot);
      expect(actualMeal.status).toBe(expMeal.status);
      expect(actualMeal.effective_assembly_min).toBe(expMeal.effective_assembly_min);
      expect(Math.abs(actualMeal.protein_g - expMeal.protein_g)).toBeLessThan(oracle.abs_tol);
      expect(Math.abs(actualMeal.fat_g - expMeal.fat_g)).toBeLessThan(oracle.abs_tol);
      expect(Math.abs(actualMeal.kcal - expMeal.kcal)).toBeLessThan(oracle.abs_tol);
      expect(Math.abs(actualMeal.cost_egp - expMeal.cost_egp)).toBeLessThan(oracle.abs_tol);
    }

    const profile: UserProfile = {
      owned_equipment_ids: [...DEFAULT_CONSTRAINED_LOADOUT_IDS],
      daily_protein_floor_g: 120,
      daily_fat_cap_g: 55,
      weekly_budget_cap: 1200,
      currency: "EGP",
      dessert_timing: "EVENING",
      weekday_day_indices: [0, 1, 2, 3, 4],
      prep_days: [0, 3],
      tolerance_g: 10,
    };

    const planRes = generateWeeklyPlan({
      profile,
      equipment_catalog: bundle.equipment_catalog ?? DEFAULT_CONSTRAINED_EQUIPMENT,
      ingredients: bundle.ingredients,
      components: bundle.components,
      meals: bundle.meals,
      seed: 20261128,
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    expect(planRes.value.entries.length).toBe(28);
    expect(planRes.value.boredom_summary.blocked_count).toBe(0);
    expect(planRes.value.boredom_summary.all_dinners_under_half).toBe(true);
    const weekdays = new Set(profile.weekday_day_indices ?? []);
    for (const entry of planRes.value.entries) {
      if (weekdays.has(entry.day_index)) {
        expect(entry.meal.dish_count).toBeLessThanOrEqual(2);
        expect(entry.effective_assembly_min).toBeLessThanOrEqual(10);
      }
    }
  });
});

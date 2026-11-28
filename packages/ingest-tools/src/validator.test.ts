import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-06/oracle.json" with { type: "json" };
import { EGYPT_NOV_2026_STAPLE_CATALOG, type EquipmentItem, type RecipeBundle } from "food-core";
import {
  FORBIDDEN_ANTI_FEATURE_KEYS,
  canonicalizeRecipeBundle,
  checkMacroChecksum,
  serializeCanonicalRecipeBundle,
  validateRecipeBundleSchema,
} from "./index.js";

function createMinimalValidBundle(): RecipeBundle {
  return {
    bundle_version: "1.0",
    region: "EGYPT_NOV_2026",
    equipment_catalog: oracle.equipment_catalog as readonly EquipmentItem[],
    ingredients: [
      EGYPT_NOV_2026_STAPLE_CATALOG.ing_quraish_tub!,
      EGYPT_NOV_2026_STAPLE_CATALOG.ing_greek_yogurt!,
    ],
    components: [
      {
        id: "comp_quraish_sauce",
        name: "Whipped Quraish Sauce",
        name_ar: "صلصة قريش مخفوقة",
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
        ingredient_usages: [{ ingredient_id: "ing_quraish_tub", grams_per_serving: 120 }],
      },
    ],
    meals: [
      {
        id: "meal_test_quraish_bowl",
        name: "Chilled Quraish Bowl",
        name_ar: "طبق قريش بارد",
        slot: "LUNCH",
        component_ids: [],
        sauce_id: "comp_quraish_sauce",
        primary_protein: "DAIRY",
        flavor_profile: "HERB_LEMON",
        texture_class: "CREAMY_CRISP",
        temp_class: "COLD",
        sensory_contrasts_count: 3,
        assembly_min: 4,
        dish_count: 1,
        no_chop_eligible: true,
        required_caps: [],
        accelerator_caps: [],
        workarounds: [],
        finisher_usages: [{ ingredient_id: "ing_greek_yogurt", grams_per_serving: 85 }],
      },
    ],
  };
}

describe("SLICE-06: RecipeBundle Schema Validator & Macro Checksum", () => {
  it("matches Kitchen OS anti-feature key bans from oracle", () => {
    expect([...FORBIDDEN_ANTI_FEATURE_KEYS].sort()).toEqual(
      [...oracle.forbidden_anti_feature_keys].sort(),
    );
  });

  it("validates a compliant RecipeBundle and canonicalizes ordering deterministically", () => {
    const bundle = createMinimalValidBundle();
    const reversed: RecipeBundle = {
      ...bundle,
      ingredients: [...bundle.ingredients].reverse(),
    };
    const resA = serializeCanonicalRecipeBundle(bundle);
    const resB = serializeCanonicalRecipeBundle(reversed);
    expect(resA.ok).toBe(true);
    expect(resB.ok).toBe(true);
    if (!resA.ok || !resB.ok) return;

    expect(resA.value).toBe(resB.value);
    expect(resA.value.endsWith("\n")).toBe(true);

    const parsed = JSON.parse(resA.value) as RecipeBundle;
    const canon = canonicalizeRecipeBundle(reversed);
    expect(parsed).toEqual(canon);
    expect(canon.ingredients[0]!.id <= canon.ingredients[1]!.id).toBe(true);
  });

  it("rejects unsupported bundle_version, non-finite numbers, duplicate IDs, and dangling refs", () => {
    const valid = createMinimalValidBundle();

    const badVer = validateRecipeBundleSchema({ ...valid, bundle_version: "2.0" });
    expect(badVer.ok).toBe(false);
    if (!badVer.ok) expect(badVer.error.code).toBe("UNSUPPORTED_SCHEMA_VERSION");

    const badNan = validateRecipeBundleSchema({
      ...valid,
      meals: [{ ...valid.meals[0]!, assembly_min: Number.NaN }],
    });
    expect(badNan.ok).toBe(false);

    const dupIng = validateRecipeBundleSchema({
      ...valid,
      ingredients: [valid.ingredients[0]!, valid.ingredients[0]!],
    });
    expect(dupIng.ok).toBe(false);

    const danglingSauce = validateRecipeBundleSchema({
      ...valid,
      meals: [{ ...valid.meals[0]!, sauce_id: "comp_missing_sauce" }],
    });
    expect(danglingSauce.ok).toBe(false);
    if (!danglingSauce.ok) expect(danglingSauce.error.code).toBe("INVALID_IMPORT_BUNDLE");
  });

  it("rejects impossible ingredient macro profiles where kcal_100g < 4*protein + 9*fat", () => {
    const valid = createMinimalValidBundle();
    const badKcal = validateRecipeBundleSchema({
      ...valid,
      ingredients: [
        {
          ...valid.ingredients[0]!,
          protein_100g: 25,
          fat_100g: 10,
          kcal_100g: 120,
        },
        valid.ingredients[1]!,
      ],
    });
    expect(badKcal.ok).toBe(false);
    if (!badKcal.ok) expect(badKcal.error.code).toBe("INVALID_INGREDIENT_SPEC");
  });

  it("rejects any nested forbidden anti-feature key", () => {
    const valid = createMinimalValidBundle();
    for (const key of oracle.forbidden_anti_feature_keys) {
      const poisoned = {
        ...valid,
        meals: [{ ...valid.meals[0]!, [key]: 123 }],
      };
      const res = validateRecipeBundleSchema(poisoned);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_IMPORT_BUNDLE");
        expect(res.error.message.toLowerCase()).toContain(key);
      }
    }
  });

  it("evaluates 4*P + 4*C + 9*F macro checksums against oracle expectations", () => {
    for (const tc of oracle.macro_checksum_cases) {
      const res = checkMacroChecksum({
        protein_g: tc.protein_g,
        carbs_g: tc.carbs_g,
        fat_g: tc.fat_g,
        reported_kcal: tc.reported_kcal,
        tolerance_ratio: tc.tolerance_ratio,
      });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      expect(Math.abs(res.value.expected_kcal - tc.expected_kcal)).toBeLessThan(oracle.abs_tol);
      expect(res.value.within_tolerance).toBe(tc.expected_ok);
    }
  });
});

import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { computeRecipeMacros, generateWeeklyPlan, type Recipe } from "food-core";
import {
  BUILT_IN_RECIPES,
  CURATED_MEAL_PACKS,
  DEFAULT_PROFILE_V2,
  DexieKitchenStore,
  EGYPT_INGREDIENTS,
  MemoryKitchenStore,
} from "./index.js";

describe("Kitchen OS V2 catalog & unified storage", () => {
  it("validates every built-in recipe & meal pack references real ingredients and recipes", () => {
    const ingMap = new Map(EGYPT_INGREDIENTS.map((i) => [i.id, i]));
    const recMap = new Map(BUILT_IN_RECIPES.map((r) => [r.id, r]));

    expect(EGYPT_INGREDIENTS.length).toBeGreaterThanOrEqual(25);
    expect(BUILT_IN_RECIPES.length).toBeGreaterThanOrEqual(24);
    expect(CURATED_MEAL_PACKS.length).toBe(4);

    for (const recipe of BUILT_IN_RECIPES) {
      expect(recipe.ingredients.length).toBeGreaterThan(0);
      expect(recipe.steps.length).toBeGreaterThan(0);
      for (const usage of recipe.ingredients) {
        expect(ingMap.has(usage.ingredient_id)).toBe(true);
      }
      const macros = computeRecipeMacros(recipe, ingMap);
      expect(macros.kcal).toBeGreaterThan(50);
      expect(macros.protein_g).toBeGreaterThan(10);
    }

    for (const pack of CURATED_MEAL_PACKS) {
      for (const id of pack.recipe_ids) {
        expect(recMap.has(id)).toBe(true);
      }
    }
  });

  it("persists and round-trips full V2 state cleanly across Dexie and Memory stores", async () => {
    const stores = [
      new MemoryKitchenStore(),
      new DexieKitchenStore(`kitchen_os_v2_test_${Date.now()}`),
    ];

    const customRecipe: Recipe = {
      id: "custom_shawarma_bowl",
      name_ar: "شاورما فراخ بيتي",
      name_en: "Homemade Chicken Shawarma Bowl",
      category: "main",
      gear: ["stovetop"],
      prep_min: 5,
      cook_min: 10,
      batch_yield_servings: 3,
      fridge_days: 3,
      tags: ["high_protein"],
      ingredients: [
        { ingredient_id: "chicken_breast", grams: 180 },
        { ingredient_id: "white_rice", grams: 80 },
      ],
      steps: [{ text_ar: "شوح الفراخ مع بهارات الشاورما", text_en: "Sear with shawarma spice" }],
    };

    for (const store of stores) {
      const profile = { ...DEFAULT_PROFILE_V2, onboarded: true, calories_target: 2300 };
      const plan = generateWeeklyPlan({
        profile,
        recipes: BUILT_IN_RECIPES,
        ingredients: EGYPT_INGREDIENTS,
        pack: CURATED_MEAL_PACKS[0],
        seed: 5,
      });

      await store.saveProfile(profile);
      await store.saveActivePlan(plan);
      await store.savePriceOverrides({ chicken_breast: 230 });
      await store.saveCheckedIngredients(["white_rice"]);
      await store.saveCustomRecipe(customRecipe);

      const loaded = await store.loadState();
      expect(loaded.profile.calories_target).toBe(2300);
      expect(loaded.activePlan?.days).toHaveLength(7);
      expect(loaded.priceOverrides.chicken_breast).toBe(230);
      expect(loaded.checkedIngredientIds).toEqual(["white_rice"]);
      expect(loaded.customRecipes).toHaveLength(1);

      const backup = await store.exportBackup();
      expect(backup.schema_version).toBe("2.0");

      const freshStore = new MemoryKitchenStore();
      const imported = await freshStore.importBackup(backup);
      expect(imported.profile.calories_target).toBe(2300);
      expect(imported.customRecipes[0]?.id).toBe("custom_shawarma_bowl");
      expect(imported.checkedIngredientIds).toEqual(["white_rice"]);
    }
  });
});

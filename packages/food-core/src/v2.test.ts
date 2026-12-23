import { describe, expect, it } from "vitest";
import {
  applyFiveMinRescue,
  applySwap,
  buildGrocerySummary,
  calculateRecommendedTargets,
  computeDayMacros,
  computeRecipeMacros,
  formatHumanBuyQuantity,
  formatHumanRecipeQuantity,
  formatMoney,
  formatPriceRange,
  generateWeeklyPlan,
  isRecipeCompatible,
  parseExternalPriceList,
  rankSwapCandidates,
  stampBatchRecipe,
  type Ingredient,
  type MealPack,
  type Recipe,
  type UserProfile,
} from "./index.js";

const TEST_INGREDIENTS: readonly Ingredient[] = [
  {
    id: "chicken",
    name_ar: "صدور فراخ",
    name_en: "Chicken Breast",
    aisle: "meat",
    shelf: "fresh",
    purchase: {
      kind: "weight_kg",
      unit_g: 1000,
      pack_units: 1,
      unit_label_ar: "كيلو",
      unit_label_en: "kg",
      price_unit_ar: "كيلو",
      price_unit_en: "kg",
    },
    price_low_egp: 210,
    price_high_egp: 265,
    kcal_100g: 120,
    protein_100g: 22.5,
    carbs_100g: 0,
    fat_100g: 2.6,
  },
  {
    id: "rice",
    name_ar: "أرز أبيض",
    name_en: "White Rice",
    aisle: "pantry",
    shelf: "pantry",
    purchase: {
      kind: "weight_kg",
      unit_g: 1000,
      pack_units: 1,
      unit_label_ar: "كيلو",
      unit_label_en: "kg",
      price_unit_ar: "كيلو",
      price_unit_en: "kg",
    },
    price_low_egp: 27,
    price_high_egp: 36,
    kcal_100g: 360,
    protein_100g: 7,
    carbs_100g: 79,
    fat_100g: 0.6,
  },
  {
    id: "eggs",
    name_ar: "بيض",
    name_en: "Eggs",
    aisle: "dairy",
    shelf: "fresh",
    purchase: {
      kind: "count_pack",
      unit_g: 55,
      pack_units: 30,
      unit_label_ar: "بيضة",
      unit_label_en: "egg",
      price_unit_ar: "طبق ٣٠ بيضة",
      price_unit_en: "30-egg carton",
    },
    price_low_egp: 140,
    price_high_egp: 175,
    kcal_100g: 143,
    protein_100g: 12.6,
    carbs_100g: 0.7,
    fat_100g: 9.5,
  },
  {
    id: "quraish",
    name_ar: "جبنة قريش",
    name_en: "Quraish Cheese",
    aisle: "dairy",
    shelf: "fresh",
    purchase: {
      kind: "weight_kg",
      unit_g: 1000,
      pack_units: 1,
      unit_label_ar: "كيلو",
      unit_label_en: "kg",
      price_unit_ar: "كيلو",
      price_unit_en: "kg",
    },
    price_low_egp: 85,
    price_high_egp: 135,
    kcal_100g: 98,
    protein_100g: 17,
    carbs_100g: 3.4,
    fat_100g: 1.5,
  },
  {
    id: "tuna",
    name_ar: "تونة مفتتة",
    name_en: "Canned Tuna",
    aisle: "pantry",
    shelf: "pantry",
    purchase: {
      kind: "unit_item",
      unit_g: 140,
      pack_units: 1,
      unit_label_ar: "علبة",
      unit_label_en: "can",
      price_unit_ar: "علبة",
      price_unit_en: "can",
    },
    price_low_egp: 36,
    price_high_egp: 55,
    kcal_100g: 100,
    protein_100g: 21,
    carbs_100g: 0,
    fat_100g: 1,
  },
  {
    id: "oats",
    name_ar: "شوفان",
    name_en: "Rolled Oats",
    aisle: "pantry",
    shelf: "pantry",
    purchase: {
      kind: "unit_item",
      unit_g: 500,
      pack_units: 1,
      unit_label_ar: "عبوة ٥٠٠جم",
      unit_label_en: "500g pack",
      price_unit_ar: "عبوة ٥٠٠جم",
      price_unit_en: "500g pack",
    },
    price_low_egp: 45,
    price_high_egp: 65,
    kcal_100g: 379,
    protein_100g: 13.5,
    carbs_100g: 67,
    fat_100g: 6.5,
  },
];

const TEST_RECIPES: readonly Recipe[] = [
  {
    id: "r_eggs_oats",
    name_ar: "بانكيك بيض وشوفان",
    name_en: "Egg & Oat Flatcake",
    category: "breakfast",
    gear: ["stovetop"],
    prep_min: 3,
    cook_min: 5,
    batch_yield_servings: 1,
    fridge_days: 1,
    tags: ["high_protein", "quick"],
    ingredients: [
      { ingredient_id: "eggs", grams: 165 },
      { ingredient_id: "oats", grams: 60 },
    ],
    steps: [{ text_ar: "اخلط وسوي", text_en: "Mix and cook" }],
  },
  {
    id: "r_chicken_rice",
    name_ar: "فراخ مشوية وأرز",
    name_en: "Seared Chicken & Rice",
    category: "main",
    gear: ["stovetop"],
    prep_min: 5,
    cook_min: 15,
    batch_yield_servings: 4,
    fridge_days: 3,
    tags: ["high_protein", "batch"],
    ingredients: [
      { ingredient_id: "chicken", grams: 200 },
      { ingredient_id: "rice", grams: 100 },
    ],
    steps: [{ text_ar: "شوح الفراخ وسوي الأرز", text_en: "Sear chicken and cook rice" }],
  },
  {
    id: "r_tuna_quraish",
    name_ar: "تونة وقريش سريعة",
    name_en: "5-Min Tuna & Quraish Bowl",
    category: "main",
    gear: ["no_cook"],
    prep_min: 4,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 1,
    tags: ["high_protein", "no_cook", "quick"],
    ingredients: [
      { ingredient_id: "tuna", grams: 140 },
      { ingredient_id: "quraish", grams: 150 },
    ],
    steps: [{ text_ar: "اخلط التونة مع القريش", text_en: "Toss tuna with Quraish" }],
  },
  {
    id: "r_oven_chicken",
    name_ar: "صينية فراخ بالفرن",
    name_en: "Oven Baked Chicken",
    category: "main",
    gear: ["oven"],
    prep_min: 10,
    cook_min: 35,
    batch_yield_servings: 4,
    fridge_days: 3,
    tags: ["high_protein"],
    ingredients: [
      { ingredient_id: "chicken", grams: 220 },
      { ingredient_id: "rice", grams: 90 },
    ],
    steps: [{ text_ar: "اخبزها في الفرن", text_en: "Bake in oven" }],
  },
  {
    id: "r_quraish_sweet",
    name_ar: "حلى القريش بالشوفان",
    name_en: "Quraish Oat Protein Cup",
    category: "sweet",
    gear: ["no_cook"],
    prep_min: 3,
    cook_min: 0,
    batch_yield_servings: 1,
    fridge_days: 2,
    tags: ["high_protein", "sweet", "no_cook"],
    ingredients: [
      { ingredient_id: "quraish", grams: 180 },
      { ingredient_id: "oats", grams: 35 },
    ],
    steps: [{ text_ar: "قلب وقدم بارد", text_en: "Stir and serve chilled" }],
  },
];

const TEST_PROFILE: UserProfile = {
  goal: "cut",
  calories_target: 1950,
  protein_target_g: 155,
  carbs_target_g: 190,
  fat_target_g: 55,
  weekly_budget_egp: 1000,
  currency: "EGP",
  price_mode: "local_market",
  meals_per_day: 3,
  include_sweet_slot: true,
  owned_gear: ["stovetop"],
  dislikes: [],
  language: "ar",
  onboarded: true,
};

describe("Kitchen OS V2 food-core (human units + honest range pricing)", () => {
  it("formats eggs by egg/carton and tuna by can — never eggs by gram/kg", () => {
    const eggs = TEST_INGREDIENTS.find((i) => i.id === "eggs")!;
    const tuna = TEST_INGREDIENTS.find((i) => i.id === "tuna")!;

    expect(formatHumanRecipeQuantity(eggs, 165, "ar")).toBe("3 بيضات");
    expect(formatHumanRecipeQuantity(eggs, 165, "en")).toBe("3 eggs");

    const eggCarton = formatHumanBuyQuantity(eggs, 1650, "ar");
    expect(eggCarton.display).toContain("طبق بيض");
    expect(eggCarton.priceUnitsQty).toBe(1);

    const tunaBuy = formatHumanBuyQuantity(tuna, 420, "en");
    expect(tunaBuy.display).toContain("3 × can");
    expect(tunaBuy.priceUnitsQty).toBe(3);

    expect(formatPriceRange(140, 175, "EGP", "ar")).toBe("~140–175 ج.م");
    expect(formatMoney(100, "USD", "en")).toBe("$2");
  });

  it("imports external JSON and CSV price sheets (e.g. Talabat/Carrefour exports)", () => {
    const csv = parseExternalPriceList(
      "eggs,158\nChicken Breast,255\nتونة مفتتة,44",
      TEST_INGREDIENTS,
    );
    expect(csv.count).toBe(3);
    expect(csv.matched.eggs).toBe(158);
    expect(csv.matched.chicken).toBe(255);
    expect(csv.matched.tuna).toBe(44);

    const json = parseExternalPriceList(
      JSON.stringify([{ name: "Eggs", price_egp: 162 }]),
      TEST_INGREDIENTS,
    );
    expect(json.matched.eggs).toBe(162);
  });

  it("calculates evidence-based gym macro targets for cut vs lean bulk", () => {
    const cut = calculateRecommendedTargets({
      sex: "male",
      age: 26,
      weight_kg: 80,
      height_cm: 178,
      activity: "moderate",
      goal: "cut",
    });
    const bulk = calculateRecommendedTargets({
      sex: "male",
      age: 26,
      weight_kg: 80,
      height_cm: 178,
      activity: "moderate",
      goal: "lean_bulk",
    });
    expect(cut.calories).toBeLessThan(bulk.calories);
    expect(cut.protein_g).toBeGreaterThanOrEqual(160);
    expect(bulk.carbs_g).toBeGreaterThan(cut.carbs_g);
  });

  it("generates an auto-scaled 7-day plan respecting gear, packs, batch stamp, swaps, and grocery ranges", () => {
    const ingMap = new Map(TEST_INGREDIENTS.map((i) => [i.id, i]));
    const recMap = new Map(TEST_RECIPES.map((r) => [r.id, r]));

    expect(isRecipeCompatible(TEST_RECIPES[3]!, ["stovetop"])).toBe(false);

    const pack: MealPack = {
      id: "pack_test",
      name_ar: "باقة التنشيف",
      name_en: "Shred Pack",
      tagline_ar: "تنشيف اقتصادي",
      tagline_en: "Budget shred",
      badge_ar: "تنشيف",
      badge_en: "CUT",
      target_goal: "cut",
      required_gear: ["stovetop"],
      hero_image: "/recipes/meal_baneh_adas_warm_bowl.webp",
      recipe_ids: ["r_eggs_oats", "r_chicken_rice", "r_tuna_quraish", "r_quraish_sweet"],
      highlights_ar: [],
      highlights_en: [],
    };

    const plan = generateWeeklyPlan({
      profile: TEST_PROFILE,
      recipes: TEST_RECIPES,
      ingredients: TEST_INGREDIENTS,
      pack,
      seed: 11,
    });
    expect(plan.days).toHaveLength(7);

    const day0 = computeDayMacros(plan.days[0]!, recMap, ingMap);
    expect(day0.planned.cost_high_egp).toBeGreaterThanOrEqual(day0.planned.cost_low_egp);

    const m = computeRecipeMacros(TEST_RECIPES[1]!, ingMap, 1.5);
    expect(m.kcal).toBe(900);

    const day0Lunch = plan.days[0]!.slots.find((s) => s.slot_type === "lunch")!;
    const stamped = stampBatchRecipe(plan, 0, day0Lunch.id, [1, 2, 3]);
    expect(stamped.days[3]!.slots.find((s) => s.slot_type === "lunch")!.locked).toBe(true);

    const swaps = rankSwapCandidates({
      plan: stamped,
      dayIndex: 0,
      slotId: day0Lunch.id,
      profile: TEST_PROFILE,
      recipes: TEST_RECIPES,
      ingredients: TEST_INGREDIENTS,
    });
    expect(swaps.length).toBeGreaterThan(0);

    const swapped = applySwap(
      stamped,
      0,
      day0Lunch.id,
      swaps[0]!.recipe.id,
      swaps[0]!.suggested_servings,
    );
    expect(swapped.days[0]!.slots.find((s) => s.id === day0Lunch.id)!.recipe_id).toBe(
      swaps[0]!.recipe.id,
    );

    const dinnerSlot = plan.days[0]!.slots.find((s) => s.slot_type === "dinner")!;
    const rescued = applyFiveMinRescue(
      plan,
      0,
      dinnerSlot.id,
      TEST_PROFILE,
      TEST_RECIPES,
      TEST_INGREDIENTS,
    );
    expect(rescued.rescueRecipe).not.toBeNull();

    const grocery = buildGrocerySummary({
      plan,
      recipesMap: recMap,
      ingredientsMap: ingMap,
      checkedIds: new Set(["rice"]),
    });
    expect(grocery.to_buy_high_egp).toBeGreaterThanOrEqual(grocery.to_buy_low_egp);
    expect(
      grocery.items.some((i) => i.ingredient_id === "eggs" && i.buy_display_ar.includes("بيض")),
    ).toBe(true);
  });
});

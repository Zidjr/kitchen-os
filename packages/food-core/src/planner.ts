import { autoScaleDayServings, computeRecipeMacros } from "./macros.js";
import type {
  DayPlan,
  GearTag,
  Ingredient,
  MealPack,
  MealSlotType,
  PlannedMealSlot,
  Recipe,
  RecipeCategory,
  SwapCandidate,
  UserProfile,
  WeeklyPlan,
} from "./types.js";

const DAYS_IN_WEEK = 7;

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Maps a daily meal slot to the recipe categories that naturally fit it.
 */
export function slotToCategories(slot: MealSlotType): readonly RecipeCategory[] {
  switch (slot) {
    case "breakfast":
      return ["breakfast", "snack"];
    case "lunch":
    case "dinner":
      return ["main"];
    case "snack":
      return ["snack", "breakfast", "sweet"];
    case "sweet":
      return ["sweet", "snack"];
  }
}

/**
 * Builds the daily slot layout based on user's meals/day and optional sweet treat preference.
 */
export function buildSlotTemplate(
  mealsPerDay: UserProfile["meals_per_day"],
  includeSweet: boolean,
): readonly MealSlotType[] {
  if (mealsPerDay === 2) {
    return includeSweet ? ["lunch", "dinner", "sweet"] : ["lunch", "dinner"];
  }
  if (mealsPerDay === 3) {
    return includeSweet
      ? ["breakfast", "lunch", "dinner", "sweet"]
      : ["breakfast", "lunch", "dinner"];
  }
  if (mealsPerDay === 4) {
    return includeSweet
      ? ["breakfast", "lunch", "dinner", "sweet"]
      : ["breakfast", "lunch", "dinner", "snack"];
  }
  return ["breakfast", "lunch", "dinner", "snack", "sweet"];
}

/**
 * Simple, transparent compatibility check: user owns needed gear and no disliked ingredients.
 */
export function isRecipeCompatible(
  recipe: Recipe,
  ownedGear: readonly GearTag[],
  dislikes: readonly string[] = [],
): boolean {
  const gearSet = new Set<GearTag>(ownedGear);
  const gearOk = recipe.gear.every((g) => g === "no_cook" || gearSet.has(g));
  if (!gearOk) return false;

  if (dislikes.length > 0) {
    const dislikeSet = new Set(dislikes);
    const hasDislike = recipe.ingredients.some((ing) => dislikeSet.has(ing.ingredient_id));
    if (hasDislike) return false;
  }
  return true;
}

function pickFromPool(
  pool: readonly Recipe[],
  fallback: readonly Recipe[],
  rng: () => number,
  avoidIds?: ReadonlySet<string>,
): Recipe {
  const source = pool.length > 0 ? pool : fallback;
  const filtered = avoidIds ? source.filter((r) => !avoidIds.has(r.id)) : source;
  const active = filtered.length > 0 ? filtered : source;
  const idx = Math.floor(rng() * active.length);
  return active[idx] ?? active[0]!;
}

export interface GenerateWeeklyPlanInput {
  readonly profile: UserProfile;
  readonly recipes: readonly Recipe[];
  readonly ingredients: readonly Ingredient[];
  readonly pack?: MealPack;
  readonly existingPlan?: WeeklyPlan | null;
  readonly seed?: number;
  readonly nowIso?: string;
}

/**
 * Transparent weekly planner:
 * - Preserves locked slots from existingPlan (unless loading a brand-new MealPack)
 * - Uses curated Meal Pack recipes when selected, or builds a practical 2-batch-repeat week
 * - Auto-scales portions per day to hit the user's exact Calorie & Protein targets
 */
export function generateWeeklyPlan(input: GenerateWeeklyPlanInput): WeeklyPlan {
  const {
    profile,
    recipes,
    ingredients,
    pack,
    existingPlan,
    seed = 42,
    nowIso = new Date().toISOString(),
  } = input;

  const rng = createPrng(seed);
  const recipesMap = new Map(recipes.map((r) => [r.id, r]));
  const ingredientsMap = new Map(ingredients.map((i) => [i.id, i]));

  const compatible = recipes.filter((r) =>
    isRecipeCompatible(r, profile.owned_gear, profile.dislikes),
  );
  const usable = compatible.length > 0 ? compatible : recipes;

  // If a pack is provided, prioritize pack recipes that are compatible (or all pack recipes if chosen explicitly)
  const packRecipes = pack
    ? pack.recipe_ids.map((id) => recipesMap.get(id)).filter((r): r is Recipe => r !== undefined)
    : [];

  const getPool = (slotType: MealSlotType): readonly Recipe[] => {
    const cats = new Set(slotToCategories(slotType));
    const packPool = packRecipes.filter((r) => cats.has(r.category));
    if (packPool.length > 0) return packPool;
    const catPool = usable.filter((r) => cats.has(r.category));
    if (catPool.length > 0) return catPool;
    return usable;
  };

  const slotTemplate = buildSlotTemplate(profile.meals_per_day, profile.include_sweet_slot);

  // Pick realistic batch anchors so gym-goers cook 2 times (Days 0-2 and Days 3-6) instead of 14 separate dishes
  const breakfastPool = getPool("breakfast");
  const mainPool = getPool("lunch");
  const snackPool = getPool("snack");
  const sweetPool = getPool("sweet");

  const bfA = pickFromPool(breakfastPool, usable, rng);
  const bfB = pickFromPool(breakfastPool, usable, rng, new Set([bfA.id]));

  const lunchA = pickFromPool(mainPool, usable, rng);
  const dinnerA = pickFromPool(mainPool, usable, rng, new Set([lunchA.id]));
  const lunchB = pickFromPool(mainPool, usable, rng, new Set([lunchA.id, dinnerA.id]));
  const dinnerB = pickFromPool(mainPool, usable, rng, new Set([lunchB.id, dinnerA.id]));

  const snackA = pickFromPool(snackPool, usable, rng);
  const snackB = pickFromPool(snackPool, usable, rng, new Set([snackA.id]));
  const sweetA = pickFromPool(sweetPool, usable, rng);
  const sweetB = pickFromPool(sweetPool, usable, rng, new Set([sweetA.id]));

  const days: DayPlan[] = [];

  for (let d = 0; d < DAYS_IN_WEEK; d += 1) {
    const isFirstHalf = d <= 2;
    const prevDay = !pack && existingPlan ? existingPlan.days[d] : undefined;

    const rawSlots: PlannedMealSlot[] = slotTemplate.map((slotType, idx) => {
      const prevSlot = prevDay?.slots.find((s) => s.slot_type === slotType);
      if (prevSlot && prevSlot.locked && recipesMap.has(prevSlot.recipe_id)) {
        return { ...prevSlot };
      }

      let chosen: Recipe;
      let batchGroupId: string | undefined;

      if (slotType === "breakfast") {
        chosen = isFirstHalf ? bfA : bfB;
      } else if (slotType === "lunch") {
        chosen = isFirstHalf ? lunchA : lunchB;
        batchGroupId = isFirstHalf ? "batch_lunch_a" : "batch_lunch_b";
      } else if (slotType === "dinner") {
        // Friday (day 6) gets a fresh dinner pick for weekend variety
        if (d === 6 && mainPool.length >= 3) {
          chosen = pickFromPool(mainPool, usable, rng, new Set([lunchB.id, dinnerB.id]));
        } else {
          chosen = isFirstHalf ? dinnerA : dinnerB;
          batchGroupId = isFirstHalf ? "batch_dinner_a" : "batch_dinner_b";
        }
      } else if (slotType === "snack") {
        chosen = isFirstHalf ? snackA : snackB;
      } else {
        chosen = isFirstHalf ? sweetA : sweetB;
      }

      return {
        id: `d${d}_${slotType}_${idx}`,
        slot_type: slotType,
        recipe_id: chosen.id,
        servings: 1,
        locked: false,
        eaten: false,
        batch_group_id: batchGroupId,
      };
    });

    const scaledDay = autoScaleDayServings(
      { day_index: d, slots: rawSlots },
      profile,
      recipesMap,
      ingredientsMap,
    );
    days.push(scaledDay);
  }

  return {
    id: existingPlan?.id ?? `plan_${seed}`,
    created_at: nowIso,
    pack_id: pack?.id,
    days,
  };
}

/**
 * MealPrepPro / Strongr Fastr Batch Stamp:
 * Copies a chosen meal (and its servings) onto multiple days so users prep 1 pot -> eat 3-4 containers.
 */
export function stampBatchRecipe(
  plan: WeeklyPlan,
  sourceDayIndex: number,
  sourceSlotId: string,
  targetDayIndices: readonly number[],
): WeeklyPlan {
  const sourceDay = plan.days[sourceDayIndex];
  const sourceSlot = sourceDay?.slots.find((s) => s.id === sourceSlotId);
  if (!sourceSlot) return plan;

  const targetSet = new Set(targetDayIndices);
  targetSet.add(sourceDayIndex);
  const groupId = `batch_${sourceSlot.recipe_id}_${sourceSlot.slot_type}`;

  const nextDays = plan.days.map((day) => {
    if (!targetSet.has(day.day_index)) return day;
    const nextSlots = day.slots.map((slot) => {
      if (slot.slot_type !== sourceSlot.slot_type) return slot;
      return {
        ...slot,
        recipe_id: sourceSlot.recipe_id,
        servings: sourceSlot.servings,
        locked: true,
        batch_group_id: groupId,
      };
    });
    return { ...day, slots: nextSlots };
  });

  return { ...plan, days: nextDays };
}

export interface RankSwapInput {
  readonly plan: WeeklyPlan;
  readonly dayIndex: number;
  readonly slotId: string;
  readonly profile: UserProfile;
  readonly recipes: readonly Recipe[];
  readonly ingredients: readonly Ingredient[];
  readonly priceOverrides?: Readonly<Record<string, number>>;
}

/**
 * Ranks ALL compatible swap options transparently (zero hidden cooldown blocks).
 * Highlights recipes that reuse ingredients already in this week's shopping list.
 */
export function rankSwapCandidates(input: RankSwapInput): readonly SwapCandidate[] {
  const { plan, dayIndex, slotId, profile, recipes, ingredients, priceOverrides = {} } = input;
  const day = plan.days[dayIndex];
  const currentSlot = day?.slots.find((s) => s.id === slotId);
  if (!currentSlot) return [];

  const recipesMap = new Map(recipes.map((r) => [r.id, r]));
  const ingredientsMap = new Map(ingredients.map((i) => [i.id, i]));
  const currentRecipe = recipesMap.get(currentSlot.recipe_id);
  const currentMacros = currentRecipe
    ? computeRecipeMacros(currentRecipe, ingredientsMap, currentSlot.servings, priceOverrides)
    : null;

  // Collect ingredients already used across the week so shared-ingredient swaps bubble up
  const weekIngredientIds = new Set<string>();
  for (const d of plan.days) {
    for (const s of d.slots) {
      if (d.day_index === dayIndex && s.id === slotId) continue;
      const r = recipesMap.get(s.recipe_id);
      if (!r) continue;
      for (const ing of r.ingredients) {
        weekIngredientIds.add(ing.ingredient_id);
      }
    }
  }

  const allowedCats = new Set(slotToCategories(currentSlot.slot_type));
  const candidates: SwapCandidate[] = [];

  for (const recipe of recipes) {
    if (recipe.id === currentSlot.recipe_id) continue;
    if (!allowedCats.has(recipe.category)) continue;
    if (!isRecipeCompatible(recipe, profile.owned_gear, profile.dislikes)) continue;

    // Suggest a serving multiplier that matches the current slot's calories (snapped to 0.25x)
    const base = computeRecipeMacros(recipe, ingredientsMap, 1, priceOverrides);
    let suggested = 1;
    if (currentMacros && base.kcal > 0) {
      const ratio = currentMacros.kcal / base.kcal;
      suggested = Math.max(0.75, Math.min(2.25, Math.round(ratio * 4) / 4));
    }

    const macros = computeRecipeMacros(recipe, ingredientsMap, suggested, priceOverrides);
    const marginal_cost_egp = currentMacros
      ? Math.round((macros.cost_egp - currentMacros.cost_egp) * 10) / 10
      : macros.cost_egp;

    const sharedCount = recipe.ingredients.filter((i) =>
      weekIngredientIds.has(i.ingredient_id),
    ).length;
    const shares_ingredients = sharedCount >= Math.ceil(recipe.ingredients.length / 2);
    const is_quick = recipe.prep_min + recipe.cook_min <= 10;

    candidates.push({
      recipe,
      suggested_servings: suggested,
      macros,
      marginal_cost_egp,
      shares_ingredients,
      is_quick,
    });
  }

  return candidates.sort((a, b) => {
    // Prioritize ingredient overlap, then lower marginal cost, then higher protein
    if (a.shares_ingredients !== b.shares_ingredients) {
      return a.shares_ingredients ? -1 : 1;
    }
    if (Math.abs(a.marginal_cost_egp - b.marginal_cost_egp) > 3) {
      return a.marginal_cost_egp - b.marginal_cost_egp;
    }
    return b.macros.protein_g - a.macros.protein_g;
  });
}

/**
 * Applies a meal swap cleanly (preserving other slots and clearing eaten flag on the replaced slot).
 */
export function applySwap(
  plan: WeeklyPlan,
  dayIndex: number,
  slotId: string,
  newRecipeId: string,
  newServings?: number,
): WeeklyPlan {
  const nextDays = plan.days.map((day) => {
    if (day.day_index !== dayIndex) return day;
    return {
      ...day,
      slots: day.slots.map((slot) => {
        if (slot.id !== slotId) return slot;
        return {
          ...slot,
          recipe_id: newRecipeId,
          servings: newServings ?? slot.servings,
          eaten: false,
          batch_group_id: undefined,
        };
      }),
    };
  });
  return { ...plan, days: nextDays };
}

/**
 * One-tap "I'm Exhausted" 5-Minute Rescue:
 * Swaps the target meal to the fastest compatible high-protein no-cook/quick recipe.
 */
export function applyFiveMinRescue(
  plan: WeeklyPlan,
  dayIndex: number,
  slotId: string,
  profile: UserProfile,
  recipes: readonly Recipe[],
  ingredients: readonly Ingredient[],
): { readonly plan: WeeklyPlan; readonly rescueRecipe: Recipe | null } {
  const candidates = rankSwapCandidates({
    plan,
    dayIndex,
    slotId,
    profile,
    recipes,
    ingredients,
  });

  const fastFirst = [...candidates].sort((a, b) => {
    const aTime = a.recipe.prep_min + a.recipe.cook_min;
    const bTime = b.recipe.prep_min + b.recipe.cook_min;
    const aNoCook = a.recipe.gear.includes("no_cook") ? 0 : 1;
    const bNoCook = b.recipe.gear.includes("no_cook") ? 0 : 1;
    if (aNoCook !== bNoCook) return aNoCook - bNoCook;
    if (aTime !== bTime) return aTime - bTime;
    return b.macros.protein_g - a.macros.protein_g;
  });

  const best = fastFirst[0];
  if (!best) return { plan, rescueRecipe: null };

  return {
    plan: applySwap(plan, dayIndex, slotId, best.recipe.id, best.suggested_servings),
    rescueRecipe: best.recipe,
  };
}

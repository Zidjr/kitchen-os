import {
  formatHumanBuyQuantity,
  formatHumanRecipeQuantity,
  resolveIngredientUnitPrice,
} from "./macros.js";
import type {
  Aisle,
  GrocerySummary,
  Ingredient,
  Language,
  PrepBatchTask,
  PriceMode,
  Recipe,
  ShoppingItem,
  WeeklyPlan,
} from "./types.js";

const AISLE_ORDER: Readonly<Record<Aisle, number>> = {
  meat: 0,
  dairy: 1,
  produce: 2,
  pantry: 3,
  spices: 4,
};

export interface BuildGroceryInput {
  readonly plan: WeeklyPlan;
  readonly recipesMap: ReadonlyMap<string, Recipe>;
  readonly ingredientsMap: ReadonlyMap<string, Ingredient>;
  readonly checkedIds?: ReadonlySet<string>;
  readonly priceOverrides?: Readonly<Record<string, number>>;
  readonly priceMode?: PriceMode;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Parses an imported price sheet (JSON object/array OR CSV lines like `eggs,155` or `صدور فراخ,245`)
 * and matches entries cleanly to known ingredient IDs by id, Arabic name, or English name.
 * Lets users drop in a Talabat Mart / Carrefour Egypt / personal price export in 1 click.
 */
export function parseExternalPriceList(
  rawText: string,
  ingredients: readonly Ingredient[],
): { readonly matched: Readonly<Record<string, number>>; readonly count: number } {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N}_ ]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

  const findIngredientId = (key: string): string | null => {
    const clean = norm(key);
    if (!clean) return null;
    for (const ing of ingredients) {
      if (ing.id === key.trim() || norm(ing.id) === clean) return ing.id;
      if (norm(ing.name_ar) === clean || norm(ing.name_en) === clean) return ing.id;
    }
    // Partial substring match for external store exports (e.g. "Carrefour Chicken Breast Fillet")
    for (const ing of ingredients) {
      if (clean.includes(norm(ing.name_en)) || norm(ing.name_en).includes(clean)) return ing.id;
      if (clean.includes(norm(ing.name_ar)) || norm(ing.name_ar).includes(clean)) return ing.id;
    }
    return null;
  };

  const matched: Record<string, number> = {};
  const trimmed = rawText.trim();
  if (!trimmed) return { matched, count: 0 };

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          if (!row || typeof row !== "object") continue;
          const rec = row as Record<string, unknown>;
          const label = String(
            rec.id ?? rec.ingredient_id ?? rec.name ?? rec.name_ar ?? rec.name_en ?? "",
          );
          const price = Number(rec.price ?? rec.price_egp ?? rec.unit_price ?? rec.egp);
          const id = findIngredientId(label);
          if (id && Number.isFinite(price) && price > 0) {
            matched[id] = round1(price);
          }
        }
      } else if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          const price = Number(v);
          const id = findIngredientId(k);
          if (id && Number.isFinite(price) && price > 0) {
            matched[id] = round1(price);
          }
        }
      }
      return { matched, count: Object.keys(matched).length };
    } catch {
      // Fall through to CSV parsing
    }
  }

  for (const line of trimmed.split(/\r?\n/)) {
    const parts = line.split(/[,;\t]/).map((p) => p.trim());
    if (parts.length < 2) continue;
    const id = findIngredientId(parts[0] ?? "");
    const price = Number(parts[1]);
    if (id && Number.isFinite(price) && price > 0) {
      matched[id] = round1(price);
    }
  }

  return { matched, count: Object.keys(matched).length };
}

/**
 * Aggregates the 7-day plan into human-friendly shopping units & honest price ranges.
 * Separates weekly fresh groceries from multi-week pantry staples (oil, honey, whey tub)
 * so a teaspoon of olive oil doesn't falsely add a 250 EGP bottle to every week's bill.
 */
export function buildGrocerySummary(input: BuildGroceryInput): GrocerySummary {
  const {
    plan,
    recipesMap,
    ingredientsMap,
    checkedIds = new Set<string>(),
    priceOverrides = {},
    priceMode = "local_market",
  } = input;

  const usageMap = new Map<string, { grams: number; mealCount: number }>();
  const recipeCounts = new Map<
    string,
    { recipe: Recipe; totalServings: number; containers: number; dayIndices: Set<number> }
  >();

  for (const day of plan.days) {
    for (const slot of day.slots) {
      const recipe = recipesMap.get(slot.recipe_id);
      if (!recipe) continue;

      const existingRec = recipeCounts.get(recipe.id);
      if (existingRec) {
        existingRec.totalServings += slot.servings;
        existingRec.containers += 1;
        existingRec.dayIndices.add(day.day_index);
      } else {
        recipeCounts.set(recipe.id, {
          recipe,
          totalServings: slot.servings,
          containers: 1,
          dayIndices: new Set([day.day_index]),
        });
      }

      for (const ingUsage of recipe.ingredients) {
        const g = ingUsage.grams * slot.servings;
        const prev = usageMap.get(ingUsage.ingredient_id);
        if (prev) {
          prev.grams += g;
          prev.mealCount += 1;
        } else {
          usageMap.set(ingUsage.ingredient_id, { grams: g, mealCount: 1 });
        }
      }
    }
  }

  const weeklyItems: ShoppingItem[] = [];
  const pantryItems: ShoppingItem[] = [];

  let totalLow = 0;
  let totalHigh = 0;
  let toBuyLow = 0;
  let toBuyHigh = 0;
  let alreadyHaveSavings = 0;
  let checkedCount = 0;
  let userPricedCount = 0;

  for (const [ingredientId, usage] of usageMap.entries()) {
    const ing = ingredientsMap.get(ingredientId);
    if (!ing) continue;

    const totalGrams = Math.round(usage.grams);
    const buyAr = formatHumanBuyQuantity(ing, totalGrams, "ar");
    const buyEn = formatHumanBuyQuantity(ing, totalGrams, "en");
    const unitPrice = resolveIngredientUnitPrice(ing, priceOverrides, priceMode);

    const qty = buyAr.priceUnitsQty;
    const itemLow = round1(qty * unitPrice.low);
    const itemHigh = round1(qty * unitPrice.high);
    const itemMid = round1((itemLow + itemHigh) / 2);
    const isPantry = Boolean(ing.purchase.is_pantry_staple);
    const checked = checkedIds.has(ing.id);

    if (unitPrice.isUser) userPricedCount += 1;

    const item: ShoppingItem = {
      ingredient_id: ing.id,
      name_ar: ing.name_ar,
      name_en: ing.name_en,
      aisle: ing.aisle,
      shelf: ing.shelf,
      is_pantry_staple: isPantry,
      total_grams: totalGrams,
      buy_display_ar: buyAr.display,
      buy_display_en: buyEn.display,
      price_units_qty: qty,
      price_unit_ar: ing.purchase.price_unit_ar,
      price_unit_en: ing.purchase.price_unit_en,
      unit_price_egp: round1(unitPrice.mid),
      unit_price_low_egp: unitPrice.low,
      unit_price_high_egp: unitPrice.high,
      has_user_price: unitPrice.isUser,
      total_cost_low_egp: itemLow,
      total_cost_high_egp: itemHigh,
      total_cost_egp: itemMid,
      checked,
      used_in_meals: usage.mealCount,
    };

    if (isPantry) {
      pantryItems.push(item);
    } else {
      weeklyItems.push(item);
      totalLow += itemLow;
      totalHigh += itemHigh;
      if (checked) {
        checkedCount += 1;
        alreadyHaveSavings += itemMid;
      } else {
        toBuyLow += itemLow;
        toBuyHigh += itemHigh;
      }
    }
  }

  const sortItems = (list: ShoppingItem[]) =>
    list.sort((a, b) => {
      const aisleDiff = AISLE_ORDER[a.aisle] - AISLE_ORDER[b.aisle];
      if (aisleDiff !== 0) return aisleDiff;
      return b.total_cost_egp - a.total_cost_egp;
    });

  sortItems(weeklyItems);
  sortItems(pantryItems);

  const prepTasks: PrepBatchTask[] = [];
  for (const entry of recipeCounts.values()) {
    if (entry.containers < 2) continue;
    const summary = entry.recipe.ingredients
      .map((u) => {
        const ing = ingredientsMap.get(u.ingredient_id);
        const totalG = Math.round(u.grams * entry.totalServings);
        return {
          ingredient_id: u.ingredient_id,
          name_ar: ing?.name_ar ?? u.ingredient_id,
          name_en: ing?.name_en ?? u.ingredient_id,
          total_grams: totalG,
          human_qty_ar: ing ? formatHumanRecipeQuantity(ing, totalG, "ar") : `${totalG}g`,
          human_qty_en: ing ? formatHumanRecipeQuantity(ing, totalG, "en") : `${totalG}g`,
        };
      })
      .sort((a, b) => b.total_grams - a.total_grams);

    prepTasks.push({
      recipe_id: entry.recipe.id,
      name_ar: entry.recipe.name_ar,
      name_en: entry.recipe.name_en,
      total_servings: round1(entry.totalServings),
      containers_count: entry.containers,
      day_indices: Array.from(entry.dayIndices).sort((a, b) => a - b),
      total_time_min: entry.recipe.prep_min + entry.recipe.cook_min,
      image_path: entry.recipe.image_path,
      ingredients_summary: summary,
    });
  }

  prepTasks.sort((a, b) => b.containers_count - a.containers_count);

  return {
    items: weeklyItems,
    pantry_items: pantryItems,
    prep_tasks: prepTasks,
    to_buy_low_egp: round1(toBuyLow),
    to_buy_high_egp: round1(toBuyHigh),
    to_buy_egp: round1((toBuyLow + toBuyHigh) / 2),
    total_low_egp: round1(totalLow),
    total_high_egp: round1(totalHigh),
    already_have_savings_egp: round1(alreadyHaveSavings),
    item_count: weeklyItems.length,
    checked_count: checkedCount,
    user_priced_count: userPricedCount,
  };
}

export function formatShoppingItemUnit(item: ShoppingItem, lang: Language): string {
  return lang === "ar" ? item.buy_display_ar : item.buy_display_en;
}

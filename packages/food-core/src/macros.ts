import type {
  ActivityLevel,
  BiometricsInput,
  CurrencyCode,
  DayMacroSummary,
  DayPlan,
  Ingredient,
  Language,
  MacroTargets,
  MacroTotals,
  MealSlotType,
  PlannedMealSlot,
  PriceMode,
  Recipe,
  UserProfile,
} from "./types.js";

export const FX_RATES_FROM_EGP: Readonly<Record<CurrencyCode, number>> = {
  EGP: 1,
  USD: 1 / 50,
  EUR: 1 / 54,
};

export const ZERO_MACROS: MacroTotals = {
  kcal: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
  cost_egp: 0,
  cost_low_egp: 0,
  cost_high_egp: 0,
};

const ACTIVITY_MULTIPLIERS: Readonly<Record<ActivityLevel, number>> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

const SERVING_STEPS: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function convertCurrency(amountEgp: number, currency: CurrencyCode): number {
  const rate = FX_RATES_FROM_EGP[currency] ?? 1;
  return amountEgp * rate;
}

export function formatMoney(amountEgp: number, currency: CurrencyCode, lang: Language): string {
  const value = convertCurrency(amountEgp, currency);
  const rounded = currency === "EGP" ? Math.round(value) : Math.round(value * 10) / 10;
  if (currency === "EGP") {
    return lang === "ar" ? `${rounded} ج.م` : `${rounded} EGP`;
  }
  if (currency === "USD") {
    return `$${rounded}`;
  }
  return `€${rounded}`;
}

/**
 * Formats an honest price range (`~140–175 ج.م`) or exact single figure if low == high.
 */
export function formatPriceRange(
  lowEgp: number,
  highEgp: number,
  currency: CurrencyCode,
  lang: Language,
): string {
  const lo = convertCurrency(lowEgp, currency);
  const hi = convertCurrency(highEgp, currency);
  const rLo = currency === "EGP" ? Math.round(lo) : Math.round(lo * 10) / 10;
  const rHi = currency === "EGP" ? Math.round(hi) : Math.round(hi * 10) / 10;

  if (Math.abs(rHi - rLo) <= (currency === "EGP" ? 3 : 0.2)) {
    return formatMoney((lowEgp + highEgp) / 2, currency, lang);
  }
  if (currency === "EGP") {
    return lang === "ar" ? `~${rLo}–${rHi} ج.م` : `~${rLo}–${rHi} EGP`;
  }
  if (currency === "USD") {
    return `~$${rLo}–$${rHi}`;
  }
  return `~€${rLo}–€${rHi}`;
}

/**
 * Resolves an ingredient's unit price range (in EGP per natural `price_unit`)
 * respecting user override and selected market tier (`local_market` vs `supermarket`).
 */
export function resolveIngredientUnitPrice(
  ing: Ingredient,
  priceOverrides: Readonly<Record<string, number>> = {},
  priceMode: PriceMode = "local_market",
): { readonly low: number; readonly high: number; readonly mid: number; readonly isUser: boolean } {
  const override = priceOverrides[ing.id];
  if (override !== undefined && Number.isFinite(override) && override > 0) {
    return { low: override, high: override, mid: override, isUser: true };
  }
  const low = ing.price_low_egp;
  const high = ing.price_high_egp;
  if (priceMode === "supermarket") {
    const smLow = Math.round((low + high) / 2);
    const smHigh = Math.round(high * 1.08);
    return { low: smLow, high: smHigh, mid: (smLow + smHigh) / 2, isUser: false };
  }
  return { low, high, mid: (low + high) / 2, isUser: false };
}

/**
 * Computes effective EGP per 1000g from the natural buying unit price.
 */
export function ingredientEgpPerKg(ing: Ingredient, unitPriceEgp: number): number {
  const packTotalGrams = Math.max(1, ing.purchase.unit_g * ing.purchase.pack_units);
  return (unitPriceEgp / packTotalGrams) * 1000;
}

/**
 * Formats an ingredient amount in a human-friendly kitchen/recipe way:
 * e.g., 150g eggs -> "3 بيضات (150g)", 140g tuna -> "1 علبة (140g)", 250g milk -> "250 مل",
 * 500g chicken -> "نص كيلو (500g)".
 */
export function formatHumanRecipeQuantity(ing: Ingredient, grams: number, lang: Language): string {
  const g = Math.round(grams);
  const { kind, unit_g, unit_label_ar, unit_label_en } = ing.purchase;

  if (kind === "count_pack") {
    const count = Math.max(1, Math.round(g / unit_g));
    if (ing.id === "eggs") {
      if (lang === "ar") {
        const word = count === 1 ? "بيضة" : count === 2 ? "بيضتين" : count <= 10 ? "بيضات" : "بيضة";
        return count === 2 ? "بيضتين" : `${count} ${word}`;
      }
      return `${count} ${count === 1 ? "egg" : "eggs"}`;
    }
    if (ing.id === "banana") {
      if (lang === "ar") {
        return count === 1 ? "موزة" : count === 2 ? "موزتين" : `${count} موزات`;
      }
      return `${count} ${count === 1 ? "banana" : "bananas"}`;
    }
    return lang === "ar" ? `${count} ${unit_label_ar}` : `${count} ${unit_label_en}`;
  }

  if (kind === "unit_item") {
    if (unit_label_en === "L") {
      return lang === "ar" ? `${g} مل` : `${g} ml`;
    }
    const units = Math.round((g / unit_g) * 2) / 2; // snap to 0.5 units (½ can, 1 cup, 1.5 packs)
    if (units >= 0.5) {
      const label = lang === "ar" ? unit_label_ar : unit_label_en;
      const qtyStr = units === 0.5 ? "½" : Number.isInteger(units) ? String(units) : String(units);
      return `${qtyStr} ${label} (${g}g)`;
    }
  }

  if (g >= 1000) {
    const kg = Math.round((g / 1000) * 4) / 4;
    return lang === "ar" ? `${kg} كيلو` : `${kg} kg`;
  }
  if (g === 500 && lang === "ar") return "نص كيلو (500g)";
  if (g === 250 && lang === "ar") return "ربع كيلو (250g)";
  return `${g}g`;
}

/**
 * Formats a weekly shopping total in the exact way people ask for it at an Egyptian market/store.
 */
export function formatHumanBuyQuantity(
  ing: Ingredient,
  totalGrams: number,
  lang: Language,
): { readonly display: string; readonly priceUnitsQty: number } {
  const g = Math.max(1, Math.round(totalGrams));
  const { kind, unit_g, pack_units, unit_label_ar, unit_label_en } = ing.purchase;

  if (kind === "count_pack") {
    const count = Math.max(1, Math.ceil(g / unit_g));
    const cartons = count / pack_units;

    if (ing.id === "eggs") {
      // People in Egypt buy eggs by exact count (6, 10, 15 = half carton) or full 30-egg cartons!
      if (count >= 25 && count <= 33) {
        return {
          display:
            lang === "ar"
              ? `طبق بيض (٣٠ بيضة · تحتاج ${count})`
              : `1 carton (30 eggs · need ${count})`,
          priceUnitsQty: 1,
        };
      }
      if (count > 33) {
        const fullCartons = Math.ceil((count - 3) / 30);
        const halfCartons = Math.ceil(count / 15) / 2;
        if (Math.abs(halfCartons - Math.floor(halfCartons) - 0.5) < 0.01 && count <= 48) {
          return {
            display: lang === "ar" ? `طبق ونص (${count} بيضة)` : `1.5 cartons (${count} eggs)`,
            priceUnitsQty: 1.5,
          };
        }
        return {
          display:
            lang === "ar"
              ? `${fullCartons} طبق بيض (${count} بيضة)`
              : `${fullCartons} cartons (${count} eggs)`,
          priceUnitsQty: fullCartons,
        };
      }
      if (count >= 13 && count <= 17) {
        return {
          display: lang === "ar" ? `نص طبق (${count} بيضة)` : `½ carton (${count} eggs)`,
          priceUnitsQty: 0.5,
        };
      }
      return {
        display: lang === "ar" ? `${count} بيضة` : `${count} eggs`,
        priceUnitsQty: round1(cartons),
      };
    }

    if (ing.id === "banana") {
      const kg = Math.max(0.5, Math.ceil((g / 1000) * 2) / 2);
      return {
        display: lang === "ar" ? `~${count} موزات (${kg} كيلو)` : `~${count} bananas (${kg} kg)`,
        priceUnitsQty: kg,
      };
    }

    return {
      display: lang === "ar" ? `${count} ${unit_label_ar}` : `${count} ${unit_label_en}`,
      priceUnitsQty: Math.max(1, Math.ceil(cartons)),
    };
  }

  if (kind === "unit_item") {
    // Tolerance of 10g so needing 145g tuna doesn't force 2 cans
    const rawUnits = g / unit_g;
    const units =
      rawUnits <= 1
        ? 1
        : g - Math.floor(rawUnits) * unit_g <= 12
          ? Math.floor(rawUnits)
          : Math.ceil(rawUnits);

    if (unit_label_en === "L") {
      return {
        display: lang === "ar" ? `${units} لتر (${g} مل)` : `${units} L (${g} ml)`,
        priceUnitsQty: units,
      };
    }
    if (ing.id === "whey_protein") {
      const scoops = Math.max(1, Math.round(g / 30));
      return {
        display: lang === "ar" ? `${scoops} سكوب (${g}g)` : `${scoops} scoops (${g}g)`,
        priceUnitsQty: round1(scoops / 30),
      };
    }
    return {
      display:
        lang === "ar"
          ? `${units} ${unit_label_ar} (${unit_g}g)`
          : `${units} × ${unit_label_en} (${unit_g}g)`,
      priceUnitsQty: units,
    };
  }

  // weight_kg: people buy in clean ¼ kg / ½ kg / 1 kg steps!
  const stepKg = g <= 350 ? 0.25 : 0.25;
  const boughtKg = Math.max(0.25, Math.ceil((g - 15) / (stepKg * 1000)) * stepKg);

  if (lang === "ar") {
    let arWeight: string;
    if (boughtKg === 0.25) arWeight = "ربع كيلو";
    else if (boughtKg === 0.5) arWeight = "نص كيلو";
    else if (boughtKg === 0.75) arWeight = "كيلو إلا ربع";
    else if (boughtKg === 1) arWeight = "١ كيلو";
    else if (boughtKg === 1.5) arWeight = "كيلو ونص";
    else arWeight = `${boughtKg} كيلو`;
    return { display: `${arWeight} (${g}g)`, priceUnitsQty: boughtKg };
  }

  return {
    display:
      boughtKg < 1 ? `${Math.round(boughtKg * 1000)}g (need ${g}g)` : `${boughtKg} kg (need ${g}g)`,
    priceUnitsQty: boughtKg,
  };
}

/**
 * Evidence-based Mifflin-St Jeor TDEE + gym-ready P/C/F macro calculator.
 */
export function calculateRecommendedTargets(input: BiometricsInput): MacroTargets {
  const weight = Math.max(35, Math.min(220, input.weight_kg));
  const height = Math.max(120, Math.min(230, input.height_cm));
  const age = Math.max(15, Math.min(90, input.age));

  const bmr =
    input.sex === "male"
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * ACTIVITY_MULTIPLIERS[input.activity];

  let calories = tdee;
  let proteinPerKg = 2.0;
  let fatPerKg = 0.8;

  if (input.goal === "cut") {
    calories = Math.max(1350, tdee - 450);
    proteinPerKg = 2.2;
    fatPerKg = 0.7;
  } else if (input.goal === "lean_bulk") {
    calories = tdee + 300;
    proteinPerKg = 2.0;
    fatPerKg = 0.85;
  }

  const roundedCalories = Math.round(calories / 25) * 25;
  const protein_g = Math.round((weight * proteinPerKg) / 5) * 5;
  const fat_g = Math.max(35, Math.round((weight * fatPerKg) / 5) * 5);
  const remainingKcal = Math.max(120, roundedCalories - protein_g * 4 - fat_g * 9);
  const carbs_g = Math.round(remainingKcal / 4 / 5) * 5;

  return {
    calories: roundedCalories,
    protein_g,
    carbs_g,
    fat_g,
  };
}

export function getGoalPresetTargets(goal: Exclude<UserProfile["goal"], "custom">): MacroTargets {
  if (goal === "cut") {
    return { calories: 1900, protein_g: 155, carbs_g: 185, fat_g: 55 };
  }
  if (goal === "lean_bulk") {
    return { calories: 2700, protein_g: 175, carbs_g: 340, fat_g: 70 };
  }
  return { calories: 2250, protein_g: 145, carbs_g: 255, fat_g: 65 };
}

/**
 * Computes nutrition and honest low–high EGP cost range for a recipe at a given serving multiplier.
 */
export function computeRecipeMacros(
  recipe: Recipe,
  ingredientsMap: ReadonlyMap<string, Ingredient>,
  servings: number = 1,
  priceOverrides: Readonly<Record<string, number>> = {},
  priceMode: PriceMode = "local_market",
): MacroTotals {
  const mult = Math.max(0.25, servings);
  let kcal = 0;
  let protein_g = 0;
  let carbs_g = 0;
  let fat_g = 0;
  let costLow = 0;
  let costHigh = 0;

  for (const usage of recipe.ingredients) {
    const ing = ingredientsMap.get(usage.ingredient_id);
    if (!ing) continue;
    const g = usage.grams * mult;
    const factor = g / 100;
    kcal += ing.kcal_100g * factor;
    protein_g += ing.protein_100g * factor;
    carbs_g += ing.carbs_100g * factor;
    fat_g += ing.fat_100g * factor;

    const unitPrice = resolveIngredientUnitPrice(ing, priceOverrides, priceMode);
    costLow += (g / 1000) * ingredientEgpPerKg(ing, unitPrice.low);
    costHigh += (g / 1000) * ingredientEgpPerKg(ing, unitPrice.high);
  }

  return {
    kcal: Math.round(kcal),
    protein_g: round1(protein_g),
    carbs_g: round1(carbs_g),
    fat_g: round1(fat_g),
    cost_low_egp: round1(costLow),
    cost_high_egp: round1(costHigh),
    cost_egp: round1((costLow + costHigh) / 2),
  };
}

export function addMacros(a: MacroTotals, b: MacroTotals): MacroTotals {
  return {
    kcal: Math.round(a.kcal + b.kcal),
    protein_g: round1(a.protein_g + b.protein_g),
    carbs_g: round1(a.carbs_g + b.carbs_g),
    fat_g: round1(a.fat_g + b.fat_g),
    cost_low_egp: round1(a.cost_low_egp + b.cost_low_egp),
    cost_high_egp: round1(a.cost_high_egp + b.cost_high_egp),
    cost_egp: round1(a.cost_egp + b.cost_egp),
  };
}

export function computeDayMacros(
  day: DayPlan,
  recipesMap: ReadonlyMap<string, Recipe>,
  ingredientsMap: ReadonlyMap<string, Ingredient>,
  priceOverrides: Readonly<Record<string, number>> = {},
  priceMode: PriceMode = "local_market",
): DayMacroSummary {
  let planned = ZERO_MACROS;
  let eaten = ZERO_MACROS;

  for (const slot of day.slots) {
    const recipe = recipesMap.get(slot.recipe_id);
    if (!recipe) continue;
    const m = computeRecipeMacros(recipe, ingredientsMap, slot.servings, priceOverrides, priceMode);
    planned = addMacros(planned, m);
    if (slot.eaten) {
      eaten = addMacros(eaten, m);
    }
  }

  return { planned, eaten };
}

function getSlotBounds(slotType: MealSlotType): readonly [number, number] {
  if (slotType === "sweet" || slotType === "snack") {
    return [0.75, 1.5];
  }
  return [0.75, 2.25];
}

export function autoScaleDayServings(
  day: DayPlan,
  profile: UserProfile,
  recipesMap: ReadonlyMap<string, Recipe>,
  ingredientsMap: ReadonlyMap<string, Ingredient>,
): DayPlan {
  if (day.slots.length === 0) return day;

  const servings = day.slots.map((slot) => (slot.locked ? slot.servings : 1));
  const baseMacros = day.slots.map((slot) => {
    const r = recipesMap.get(slot.recipe_id);
    return r ? computeRecipeMacros(r, ingredientsMap, 1) : ZERO_MACROS;
  });

  const scoreServings = (arr: readonly number[]): number => {
    let kcal = 0;
    let protein = 0;
    for (let i = 0; i < arr.length; i += 1) {
      kcal += baseMacros[i]!.kcal * arr[i]!;
      protein += baseMacros[i]!.protein_g * arr[i]!;
    }
    const calErr = Math.abs(kcal - profile.calories_target) / Math.max(1, profile.calories_target);
    const protDeficit =
      Math.max(0, profile.protein_target_g - protein) / Math.max(1, profile.protein_target_g);
    const protExcess =
      Math.max(0, protein - profile.protein_target_g * 1.15) /
      Math.max(1, profile.protein_target_g);
    return calErr * 1.15 + protDeficit * 1.6 + protExcess * 0.4;
  };

  for (let pass = 0; pass < 3; pass += 1) {
    let improved = false;
    for (let i = 0; i < day.slots.length; i += 1) {
      const slot = day.slots[i]!;
      if (slot.locked) continue;
      const [minS, maxS] = getSlotBounds(slot.slot_type);
      let bestS = servings[i]!;
      let bestScore = scoreServings(servings);

      for (const candidate of SERVING_STEPS) {
        if (candidate < minS || candidate > maxS) continue;
        servings[i] = candidate;
        const sc = scoreServings(servings);
        if (sc + 1e-6 < bestScore) {
          bestScore = sc;
          bestS = candidate;
          improved = true;
        }
      }
      servings[i] = bestS;
    }
    if (!improved) break;
  }

  const nextSlots: PlannedMealSlot[] = day.slots.map((slot, idx) => ({
    ...slot,
    servings: servings[idx] ?? slot.servings,
  }));

  return {
    ...day,
    slots: nextSlots,
  };
}

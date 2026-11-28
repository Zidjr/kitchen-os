import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type CurrencyCode,
  type DailyEconomicsSummary,
  type DomainErrorCode,
  type Ingredient,
  type IngredientProteinEconomics,
  type IngredientTotalUsage,
  type IngredientUsage,
  type MealEconomicsEvaluation,
  type MealSlot,
  type PlanEconomicsInput,
  type PlanEconomicsSummary,
  type Result,
  type ScheduledMealEntry,
  type ShelfType,
  type ShoppingAisle,
  type ShoppingListItem,
  type UserProfile,
} from "./types.js";

export const DEFAULT_TOLERANCE_G = 10;
export const STANDARD_PROTEIN_PORTION_G = 30;

export const AISLE_ORDER: readonly ShoppingAisle[] = [
  "PRODUCE",
  "DAIRY_AND_EGGS",
  "MEAT_POULTRY_FISH",
  "PANTRY_DRY_GOODS",
  "SPICES_AND_OILS",
];

export const DEFAULT_FX_RATES_TO_EGP: Readonly<Record<CurrencyCode, number>> = {
  EGP: 1,
  USD: 50,
  EUR: 54,
};

export const EGYPT_NOV_2026_STAPLE_CATALOG: Readonly<Record<string, Ingredient>> = {
  ing_foul_dry: {
    id: "ing_foul_dry",
    name: "Dry Fava Beans (Foul)",
    name_ar: "فول تدميس جاف",
    shelf_type: "STABLE",
    aisle: "PANTRY_DRY_GOODS",
    std_pack_g: 500,
    region_price_per_kg: 63,
    currency: "EGP",
    protein_100g: 26.1,
    fat_100g: 1.5,
    kcal_100g: 341,
    tolerance_g: 10,
  },
  ing_lentils_dry: {
    id: "ing_lentils_dry",
    name: "Dry Red Lentils (Adas)",
    name_ar: "عدس أصفر جاف",
    shelf_type: "STABLE",
    aisle: "PANTRY_DRY_GOODS",
    std_pack_g: 500,
    region_price_per_kg: 67,
    currency: "EGP",
    protein_100g: 24.6,
    fat_100g: 1.1,
    kcal_100g: 352,
    tolerance_g: 10,
  },
  ing_quraish_loose: {
    id: "ing_quraish_loose",
    name: "Loose Quraish Cheese",
    name_ar: "جبنة قريش سايبة",
    shelf_type: "PERISHABLE",
    aisle: "DAIRY_AND_EGGS",
    std_pack_g: 250,
    region_price_per_kg: 85,
    currency: "EGP",
    protein_100g: 17,
    fat_100g: 1.5,
    kcal_100g: 98,
    tolerance_g: 10,
  },
  ing_quraish_tub: {
    id: "ing_quraish_tub",
    name: "Packaged Quraish Cheese (250g tub)",
    name_ar: "جبنة قريش علبة ٢٥٠ جم",
    shelf_type: "PERISHABLE",
    aisle: "DAIRY_AND_EGGS",
    std_pack_g: 250,
    region_price_per_kg: 130,
    currency: "EGP",
    protein_100g: 17,
    fat_100g: 1.5,
    kcal_100g: 98,
    tolerance_g: 10,
  },
  ing_tuna_shredded: {
    id: "ing_tuna_shredded",
    name: "Value Shredded Canned Tuna (140g)",
    name_ar: "تونة مفتتة علبة ١٤٠ جم",
    shelf_type: "STABLE",
    aisle: "PANTRY_DRY_GOODS",
    std_pack_g: 140,
    region_price_per_kg: 150,
    currency: "EGP",
    protein_100g: 21,
    fat_100g: 1,
    kcal_100g: 100,
    tolerance_g: 10,
  },
  ing_eggs_carton: {
    id: "ing_eggs_carton",
    name: "Eggs (30-Egg Carton)",
    name_ar: "بيض (طبق ٣٠ بيضة)",
    shelf_type: "PERISHABLE",
    aisle: "DAIRY_AND_EGGS",
    std_pack_g: 1500,
    region_price_per_kg: 88.34,
    currency: "EGP",
    protein_100g: 12.6,
    fat_100g: 9.5,
    kcal_100g: 143,
    tolerance_g: 10,
  },
  ing_chicken_breast_baneh: {
    id: "ing_chicken_breast_baneh",
    name: "Boneless Chicken Breast (Baneh)",
    name_ar: "صدور دجاج مخلية (بانية)",
    shelf_type: "PERISHABLE",
    aisle: "MEAT_POULTRY_FISH",
    std_pack_g: 500,
    region_price_per_kg: 215,
    currency: "EGP",
    protein_100g: 22.5,
    fat_100g: 2.6,
    kcal_100g: 120,
    tolerance_g: 10,
  },
  ing_greek_yogurt: {
    id: "ing_greek_yogurt",
    name: "Branded Greek Yogurt (170g cup)",
    name_ar: "زبادي يوناني علبة ١٧٠ جم",
    shelf_type: "PERISHABLE",
    aisle: "DAIRY_AND_EGGS",
    std_pack_g: 170,
    region_price_per_kg: 200,
    currency: "EGP",
    protein_100g: 9,
    fat_100g: 2,
    kcal_100g: 75,
    tolerance_g: 10,
  },
};

const EPS = 1e-9;

const AISLE_RANK: Readonly<Record<ShoppingAisle, number>> = {
  PRODUCE: 0,
  DAIRY_AND_EGGS: 1,
  MEAT_POULTRY_FISH: 2,
  PANTRY_DRY_GOODS: 3,
  SPICES_AND_OILS: 4,
};

const SLOT_ORDER: Readonly<Record<MealSlot, number>> = {
  BREAKFAST: 0,
  LUNCH: 1,
  DINNER: 2,
  DESSERT: 3,
};

const VALID_CURRENCIES: ReadonlySet<CurrencyCode> = new Set(["EGP", "USD", "EUR"]);
const VALID_SHELF_TYPES: ReadonlySet<ShelfType> = new Set(["PERISHABLE", "STABLE"]);

interface ValidatedIngredientContext {
  readonly ingredient: Ingredient;
  readonly sourceCurrency: CurrencyCode;
  readonly convertedPricePerKg: number;
  readonly packPrice: number;
  readonly toleranceG: number;
}

interface PackResolution {
  readonly raw_packs: number;
  readonly raw_leftover_g: number;
  readonly adjusted_packs: number;
  readonly adjusted_grams: number;
  readonly tolerance_delta_g: number;
  readonly adjusted_leftover_g: number;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function requireFinite(
  value: number,
  field: string,
  context?: Record<string, string | number>,
): Result<number> {
  if (!Number.isFinite(value)) {
    return err("NON_FINITE_NUMBER", `${field} must be a finite number`, { field, ...context });
  }
  return ok(normalizeZero(value));
}

function requireNonEmptyString(
  value: string,
  code: DomainErrorCode,
  field: string,
  targetId: string,
): Result<string> {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return err(code, `${field} must be a non-empty string`, { field, targetId });
  }
  return ok(trimmed);
}

function validateCurrencyCode(currency: CurrencyCode): Result<CurrencyCode> {
  if (!VALID_CURRENCIES.has(currency)) {
    return err("INVALID_FX_RATE", `Unsupported currency "${String(currency)}"`, {
      currency: String(currency),
    });
  }
  return ok(currency);
}

function validateFxTable(
  fxRates: Readonly<Record<CurrencyCode, number>>,
): Result<Readonly<Record<CurrencyCode, number>>> {
  for (const code of VALID_CURRENCIES) {
    const rate = fxRates[code];
    if (!Number.isFinite(rate) || rate <= 0) {
      return err("INVALID_FX_RATE", `FX rate for ${code} must be a finite positive number`, {
        currency: code,
        rate,
      });
    }
  }
  return ok(fxRates);
}

function convertCurrency(
  amount: number,
  fromCurrency: CurrencyCode,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Record<CurrencyCode, number>>,
): number {
  if (fromCurrency === targetCurrency) return normalizeZero(amount);
  return normalizeZero((amount * fxRates[fromCurrency]) / fxRates[targetCurrency]);
}

function validateIngredientSpec(
  ingredient: Ingredient,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Record<CurrencyCode, number>>,
  defaultToleranceG: number,
): Result<ValidatedIngredientContext> {
  const validId = requireNonEmptyString(
    ingredient.id,
    "INVALID_INGREDIENT_SPEC",
    "id",
    ingredient.id,
  );
  if (!validId.ok) return validId;

  const validName = requireNonEmptyString(
    ingredient.name,
    "INVALID_INGREDIENT_SPEC",
    "name",
    ingredient.id,
  );
  if (!validName.ok) return validName;

  if (ingredient.name_ar !== undefined) {
    const validNameAr = requireNonEmptyString(
      ingredient.name_ar,
      "INVALID_INGREDIENT_SPEC",
      "name_ar",
      ingredient.id,
    );
    if (!validNameAr.ok) return validNameAr;
  }

  if (!VALID_SHELF_TYPES.has(ingredient.shelf_type) || AISLE_RANK[ingredient.aisle] === undefined) {
    return err("INVALID_INGREDIENT_SPEC", "Invalid shelf_type or aisle on ingredient", {
      ingredientId: ingredient.id,
    });
  }

  const numericChecks: readonly [number, string][] = [
    [ingredient.std_pack_g, "std_pack_g"],
    [ingredient.region_price_per_kg, "region_price_per_kg"],
    [ingredient.protein_100g, "protein_100g"],
    [ingredient.fat_100g, "fat_100g"],
    [ingredient.kcal_100g, "kcal_100g"],
  ];
  for (const [val, field] of numericChecks) {
    const fin = requireFinite(val, field, { ingredientId: ingredient.id });
    if (!fin.ok) return fin;
  }

  const tolRaw = ingredient.tolerance_g ?? defaultToleranceG;
  const tolFin = requireFinite(tolRaw, "tolerance_g", { ingredientId: ingredient.id });
  if (!tolFin.ok) return tolFin;

  if (
    ingredient.std_pack_g <= 0 ||
    ingredient.region_price_per_kg < 0 ||
    ingredient.protein_100g < 0 ||
    ingredient.protein_100g > 100 ||
    ingredient.fat_100g < 0 ||
    ingredient.fat_100g > 100 ||
    ingredient.protein_100g + ingredient.fat_100g > 100 + EPS ||
    ingredient.kcal_100g < 0 ||
    tolFin.value < 0
  ) {
    return err("INVALID_INGREDIENT_SPEC", `Invalid nutrition or pack bounds for ${ingredient.id}`, {
      ingredientId: ingredient.id,
    });
  }

  const sourceCurrency = ingredient.currency ?? "EGP";
  const validSource = validateCurrencyCode(sourceCurrency);
  if (!validSource.ok) return validSource;

  const convertedPricePerKg = convertCurrency(
    ingredient.region_price_per_kg,
    sourceCurrency,
    targetCurrency,
    fxRates,
  );
  const packPrice = normalizeZero(convertedPricePerKg * (ingredient.std_pack_g / 1000));

  return ok({
    ingredient,
    sourceCurrency,
    convertedPricePerKg,
    packPrice,
    toleranceG: tolFin.value,
  });
}

function resolveOrValidateIngredient(
  ingredientId: string,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  cache: Map<string, ValidatedIngredientContext>,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Record<CurrencyCode, number>>,
  defaultToleranceG: number,
): Result<ValidatedIngredientContext> {
  const cached = cache.get(ingredientId);
  if (cached !== undefined) return ok(cached);

  const ingredient = ingredientsById.get(ingredientId);
  if (ingredient === undefined) {
    return err("UNKNOWN_INGREDIENT_ID", `Unknown ingredient "${ingredientId}"`, { ingredientId });
  }

  const validated = validateIngredientSpec(ingredient, targetCurrency, fxRates, defaultToleranceG);
  if (!validated.ok) return validated;
  cache.set(ingredientId, validated.value);
  return validated;
}

function validateUserProfile(
  profile: UserProfile,
  fxRates: Readonly<Record<CurrencyCode, number>>,
): Result<{ readonly currency: CurrencyCode; readonly toleranceG: number }> {
  const validCurrency = validateCurrencyCode(profile.currency);
  if (!validCurrency.ok) return validCurrency;

  const targetChecks: readonly [number, string][] = [
    [profile.daily_protein_floor_g, "daily_protein_floor_g"],
    [profile.daily_fat_cap_g, "daily_fat_cap_g"],
    [profile.weekly_budget_cap, "weekly_budget_cap"],
  ];
  for (const [val, field] of targetChecks) {
    const fin = requireFinite(val, field);
    if (!fin.ok) return fin;
    if (fin.value < 0) {
      return err("INVALID_PROFILE_TARGET", `${field} must be non-negative`, { field, value: val });
    }
  }

  const tolRaw = profile.tolerance_g ?? DEFAULT_TOLERANCE_G;
  const tolFin = requireFinite(tolRaw, "tolerance_g");
  if (!tolFin.ok) return tolFin;
  if (tolFin.value < 0) {
    return err("INVALID_PROFILE_TARGET", "profile tolerance_g must be non-negative", {
      value: tolRaw,
    });
  }

  const validFx = validateFxTable(fxRates);
  if (!validFx.ok) return validFx;

  return ok({ currency: validCurrency.value, toleranceG: tolFin.value });
}

function collectMealUsages(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
): Result<readonly IngredientUsage[]> {
  const usages: IngredientUsage[] = [];

  for (const componentId of meal.component_ids) {
    const component = componentsById.get(componentId);
    if (component === undefined) {
      return err("UNKNOWN_COMPONENT_ID", `Unknown component_id "${componentId}" in meal`, {
        mealId: meal.id,
        componentId,
      });
    }
    if (component.ingredient_usages !== undefined) {
      usages.push(...component.ingredient_usages);
    }
  }

  if (meal.sauce_id !== undefined) {
    const sauce = componentsById.get(meal.sauce_id);
    if (sauce === undefined) {
      return err("UNKNOWN_COMPONENT_ID", `Unknown sauce_id "${meal.sauce_id}" in meal`, {
        mealId: meal.id,
        componentId: meal.sauce_id,
      });
    }
    if (sauce.ingredient_usages !== undefined) {
      usages.push(...sauce.ingredient_usages);
    }
  }

  if (meal.finisher_usages !== undefined) {
    usages.push(...meal.finisher_usages);
  }

  return ok(usages);
}

function evaluateMealInternal(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  cache: Map<string, ValidatedIngredientContext>,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Record<CurrencyCode, number>>,
  defaultToleranceG: number,
): Result<MealEconomicsEvaluation> {
  const validId = requireNonEmptyString(meal.id, "INVALID_FEATURE_VALUE", "id", meal.id);
  if (!validId.ok) return validId;

  const usagesResult = collectMealUsages(meal, componentsById);
  if (!usagesResult.ok) return usagesResult;

  const consolidated = new Map<string, number>();
  for (const usage of usagesResult.value) {
    const fin = requireFinite(usage.grams_per_serving, "grams_per_serving", {
      mealId: meal.id,
      ingredientId: usage.ingredient_id,
    });
    if (!fin.ok) return fin;
    if (fin.value < 0) {
      return err("INVALID_QUANTITY", "grams_per_serving must be non-negative", {
        mealId: meal.id,
        ingredientId: usage.ingredient_id,
        grams: usage.grams_per_serving,
      });
    }

    const ctxResult = resolveOrValidateIngredient(
      usage.ingredient_id,
      ingredientsById,
      cache,
      targetCurrency,
      fxRates,
      defaultToleranceG,
    );
    if (!ctxResult.ok) return ctxResult;

    consolidated.set(usage.ingredient_id, (consolidated.get(usage.ingredient_id) ?? 0) + fin.value);
  }

  const sortedIds = [...consolidated.keys()].sort(compareAscii);
  const ingredients: IngredientTotalUsage[] = [];
  let proteinG = 0;
  let fatG = 0;
  let kcal = 0;
  let consumedCost = 0;

  for (const ingredientId of sortedIds) {
    const grams = normalizeZero(consolidated.get(ingredientId)!);
    const ctx = cache.get(ingredientId)!;
    const ing = ctx.ingredient;
    const itemCost = normalizeZero((grams / 1000) * ctx.convertedPricePerKg);

    proteinG += (grams / 100) * ing.protein_100g;
    fatG += (grams / 100) * ing.fat_100g;
    kcal += (grams / 100) * ing.kcal_100g;
    consumedCost += itemCost;

    ingredients.push({
      ingredient_id: ingredientId,
      grams,
      consumed_cost: itemCost,
    });
  }

  return ok({
    meal_id: meal.id,
    slot: meal.slot,
    currency: targetCurrency,
    protein_g: normalizeZero(proteinG),
    fat_g: normalizeZero(fatG),
    kcal: normalizeZero(kcal),
    consumed_cost: normalizeZero(consumedCost),
    ingredients,
  });
}

function resolvePackQuantity(
  totalGrams: number,
  packSizeG: number,
  mealUseCount: number,
  tolerancePerUseG: number,
  applyTolerance: boolean,
): PackResolution {
  if (totalGrams <= EPS) {
    return {
      raw_packs: 0,
      raw_leftover_g: 0,
      adjusted_packs: 0,
      adjusted_grams: 0,
      tolerance_delta_g: 0,
      adjusted_leftover_g: 0,
    };
  }

  const rawPacks = Math.max(1, Math.ceil((totalGrams - EPS) / packSizeG));
  const rawLeftover = normalizeZero(Math.max(0, rawPacks * packSizeG - totalGrams));
  const flexBudget = applyTolerance ? mealUseCount * tolerancePerUseG : 0;
  const floorPacks = Math.floor((totalGrams + EPS) / packSizeG);
  const excessAboveFloor = totalGrams - floorPacks * packSizeG;

  if (floorPacks >= 1 && excessAboveFloor > EPS && excessAboveFloor <= flexBudget + EPS) {
    const adjustedGrams = normalizeZero(floorPacks * packSizeG);
    return {
      raw_packs: rawPacks,
      raw_leftover_g: rawLeftover,
      adjusted_packs: floorPacks,
      adjusted_grams: adjustedGrams,
      tolerance_delta_g: normalizeZero(adjustedGrams - totalGrams),
      adjusted_leftover_g: 0,
    };
  }

  if (rawLeftover > EPS && rawLeftover <= flexBudget + EPS) {
    const adjustedGrams = normalizeZero(rawPacks * packSizeG);
    return {
      raw_packs: rawPacks,
      raw_leftover_g: rawLeftover,
      adjusted_packs: rawPacks,
      adjusted_grams: adjustedGrams,
      tolerance_delta_g: normalizeZero(adjustedGrams - totalGrams),
      adjusted_leftover_g: 0,
    };
  }

  return {
    raw_packs: rawPacks,
    raw_leftover_g: rawLeftover,
    adjusted_packs: rawPacks,
    adjusted_grams: normalizeZero(totalGrams),
    tolerance_delta_g: 0,
    adjusted_leftover_g: rawLeftover,
  };
}

/**
 * Computes unit economics per 30g protein and per retail pack for an ingredient
 * converted to `targetCurrency` using explicit pure FX rates.
 */
export function evaluateIngredientProteinEconomics(
  ingredient: Ingredient,
  targetCurrency: CurrencyCode = "EGP",
  fxRates: Readonly<Record<CurrencyCode, number>> = DEFAULT_FX_RATES_TO_EGP,
): Result<IngredientProteinEconomics> {
  const validTarget = validateCurrencyCode(targetCurrency);
  if (!validTarget.ok) return validTarget;

  const validFx = validateFxTable(fxRates);
  if (!validFx.ok) return validFx;

  const ctxResult = validateIngredientSpec(
    ingredient,
    validTarget.value,
    validFx.value,
    DEFAULT_TOLERANCE_G,
  );
  if (!ctxResult.ok) return ctxResult;

  const ctx = ctxResult.value;
  const proteinPerPack = normalizeZero((ingredient.std_pack_g / 100) * ingredient.protein_100g);

  if (ingredient.protein_100g <= 0) {
    return ok({
      ingredient_id: ingredient.id,
      name: ingredient.name,
      ...(ingredient.name_ar !== undefined ? { name_ar: ingredient.name_ar } : {}),
      currency: validTarget.value,
      price_per_kg: ctx.convertedPricePerKg,
      pack_price: ctx.packPrice,
      protein_per_pack_g: proteinPerPack,
      cost_per_30g_protein: null,
      fat_per_30g_protein_g: null,
      kcal_per_30g_protein: null,
    });
  }

  const ratio = STANDARD_PROTEIN_PORTION_G / ingredient.protein_100g;
  return ok({
    ingredient_id: ingredient.id,
    name: ingredient.name,
    ...(ingredient.name_ar !== undefined ? { name_ar: ingredient.name_ar } : {}),
    currency: validTarget.value,
    price_per_kg: ctx.convertedPricePerKg,
    pack_price: ctx.packPrice,
    protein_per_pack_g: proteinPerPack,
    cost_per_30g_protein: normalizeZero((ratio / 10) * ctx.convertedPricePerKg),
    fat_per_30g_protein_g: normalizeZero(ratio * ingredient.fat_100g),
    kcal_per_30g_protein: normalizeZero(ratio * ingredient.kcal_100g),
  });
}

/**
 * Computes the cost of sourcing `dailyProteinTargetG` protein per day exclusively
 * from a single ingredient over `days` days (default 30d Egypt benchmark comparison).
 */
export function computeMonthlySingleProteinCost(
  ingredient: Ingredient,
  dailyProteinTargetG: number,
  days = 30,
  targetCurrency: CurrencyCode = "EGP",
  fxRates: Readonly<Record<CurrencyCode, number>> = DEFAULT_FX_RATES_TO_EGP,
): Result<number> {
  const finTarget = requireFinite(dailyProteinTargetG, "dailyProteinTargetG");
  if (!finTarget.ok) return finTarget;
  const finDays = requireFinite(days, "days");
  if (!finDays.ok) return finDays;

  if (finTarget.value < 0 || finDays.value <= 0) {
    return err("INVALID_QUANTITY", "dailyProteinTargetG must be >= 0 and days must be > 0", {
      dailyProteinTargetG,
      days,
    });
  }

  const validTarget = validateCurrencyCode(targetCurrency);
  if (!validTarget.ok) return validTarget;

  const validFx = validateFxTable(fxRates);
  if (!validFx.ok) return validFx;

  const ctxResult = validateIngredientSpec(
    ingredient,
    validTarget.value,
    validFx.value,
    DEFAULT_TOLERANCE_G,
  );
  if (!ctxResult.ok) return ctxResult;

  if (finTarget.value === 0) return ok(0);
  if (ingredient.protein_100g <= 0) {
    return err(
      "INVALID_INGREDIENT_SPEC",
      `Cannot compute single-protein cost for zero-protein ingredient "${ingredient.id}"`,
      { ingredientId: ingredient.id },
    );
  }

  const kgPerDay = (finTarget.value / ingredient.protein_100g) * 0.1;
  return ok(normalizeZero(kgPerDay * ctxResult.value.convertedPricePerKg * finDays.value));
}

/**
 * Computes per-meal protein, fat, kcal, and consumed ingredient value across
 * referenced `BatchComponent`s, optional `sauce_id`, and `finisher_usages`.
 */
export function calculateMealEconomics(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  targetCurrency: CurrencyCode = "EGP",
  fxRates: Readonly<Record<CurrencyCode, number>> = DEFAULT_FX_RATES_TO_EGP,
): Result<MealEconomicsEvaluation> {
  const validTarget = validateCurrencyCode(targetCurrency);
  if (!validTarget.ok) return validTarget;

  const validFx = validateFxTable(fxRates);
  if (!validFx.ok) return validFx;

  const cache = new Map<string, ValidatedIngredientContext>();
  return evaluateMealInternal(
    meal,
    componentsById,
    ingredientsById,
    cache,
    validTarget.value,
    validFx.value,
    DEFAULT_TOLERANCE_G,
  );
}

/**
 * Evaluates full multi-day plan macros, consumed value vs checkout grocery spend
 * (respecting Pre-Shop Cross-Off), discrete package waste `W(P)` with two-sided
 * `+/-10g` per-use realism snapping, and >=2-meal perishable overlap checks.
 */
export function evaluatePlanEconomics(input: PlanEconomicsInput): Result<PlanEconomicsSummary> {
  const fxRates = input.fx_rates ?? DEFAULT_FX_RATES_TO_EGP;
  const profileResult = validateUserProfile(input.profile, fxRates);
  if (!profileResult.ok) return profileResult;

  const { currency: targetCurrency, toleranceG: defaultToleranceG } = profileResult.value;
  const applyTolerance = input.apply_tolerance ?? true;
  const alreadyHaveSet = new Set(input.already_have_ingredient_ids ?? []);

  const normalizedEntries: ScheduledMealEntry[] = [];
  const seenSlots = new Set<string>();
  for (const entry of input.entries) {
    if (!Number.isInteger(entry.day_index) || entry.day_index < 0) {
      return err("INVALID_DAY_INDEX", "day_index must be a non-negative integer", {
        dayIndex: entry.day_index,
        mealId: entry.meal.id,
      });
    }
    const dayIndex = entry.day_index + 0;
    const slotKey = `${dayIndex}::${entry.meal.slot}`;
    if (seenSlots.has(slotKey)) {
      return err(
        "DUPLICATE_SLOT_ASSIGNMENT",
        `Duplicate assignment for day ${dayIndex} slot ${entry.meal.slot}`,
        { dayIndex, slot: entry.meal.slot, mealId: entry.meal.id },
      );
    }
    seenSlots.add(slotKey);
    normalizedEntries.push({ day_index: dayIndex, meal: entry.meal });
  }

  normalizedEntries.sort(
    (a, b) => a.day_index - b.day_index || SLOT_ORDER[a.meal.slot] - SLOT_ORDER[b.meal.slot],
  );

  const ingredientCache = new Map<string, ValidatedIngredientContext>();
  const mealsByDay = new Map<number, MealEconomicsEvaluation[]>();
  const mealGramsByIngredient = new Map<string, number[]>();

  for (const entry of normalizedEntries) {
    const mealResult = evaluateMealInternal(
      entry.meal,
      input.componentsById,
      input.ingredientsById,
      ingredientCache,
      targetCurrency,
      fxRates,
      defaultToleranceG,
    );
    if (!mealResult.ok) return mealResult;

    const mealEval = mealResult.value;
    const dayMeals = mealsByDay.get(entry.day_index) ?? [];
    dayMeals.push(mealEval);
    mealsByDay.set(entry.day_index, dayMeals);

    for (const usage of mealEval.ingredients) {
      if (usage.grams <= EPS) continue;
      const list = mealGramsByIngredient.get(usage.ingredient_id) ?? [];
      list.push(usage.grams);
      mealGramsByIngredient.set(usage.ingredient_id, list);
    }
  }

  const dailySummaries: DailyEconomicsSummary[] = [];
  let totalProtein = 0;
  let totalFat = 0;
  let totalKcal = 0;
  let totalConsumedCost = 0;
  let daysMeetingProtein = 0;
  let daysWithinFat = 0;

  for (const [dayIndex, meals] of [...mealsByDay.entries()].sort((a, b) => a[0] - b[0])) {
    let dayProtein = 0;
    let dayFat = 0;
    let dayKcal = 0;
    let dayCost = 0;
    for (const m of meals) {
      dayProtein += m.protein_g;
      dayFat += m.fat_g;
      dayKcal += m.kcal;
      dayCost += m.consumed_cost;
    }

    const meetsProteinFloor = dayProtein + EPS >= input.profile.daily_protein_floor_g;
    const withinFatCap = dayFat <= input.profile.daily_fat_cap_g + EPS;
    if (meetsProteinFloor) daysMeetingProtein += 1;
    if (withinFatCap) daysWithinFat += 1;

    totalProtein += dayProtein;
    totalFat += dayFat;
    totalKcal += dayKcal;
    totalConsumedCost += dayCost;

    dailySummaries.push({
      day_index: dayIndex,
      meal_count: meals.length,
      protein_g: normalizeZero(dayProtein),
      fat_g: normalizeZero(dayFat),
      kcal: normalizeZero(dayKcal),
      consumed_cost: normalizeZero(dayCost),
      meets_protein_floor: meetsProteinFloor,
      within_fat_cap: withinFatCap,
      protein_deficit_g: normalizeZero(
        Math.max(0, input.profile.daily_protein_floor_g - dayProtein),
      ),
      fat_excess_g: normalizeZero(Math.max(0, dayFat - input.profile.daily_fat_cap_g)),
      meals,
    });
  }

  const orderedIngredientIds = [...mealGramsByIngredient.keys()].sort((a, b) => {
    const aisleDiff =
      AISLE_RANK[ingredientCache.get(a)!.ingredient.aisle] -
      AISLE_RANK[ingredientCache.get(b)!.ingredient.aisle];
    return aisleDiff !== 0 ? aisleDiff : compareAscii(a, b);
  });

  const shoppingList: ShoppingListItem[] = [];
  const flaggedSingleUsePerishables: string[] = [];
  let packageWasteRawG = 0;
  let packageWasteAdjustedG = 0;
  let unpooledWasteRawG = 0;
  let groceryPurchaseCost = 0;

  for (const ingredientId of orderedIngredientIds) {
    const ctx = ingredientCache.get(ingredientId)!;
    const ing = ctx.ingredient;
    const mealUses = mealGramsByIngredient.get(ingredientId)!;
    const mealUseCount = mealUses.length;
    const totalRawGrams = normalizeZero(mealUses.reduce((acc, g) => acc + g, 0));

    const pack = resolvePackQuantity(
      totalRawGrams,
      ing.std_pack_g,
      mealUseCount,
      ctx.toleranceG,
      applyTolerance,
    );

    let unpooledLeftoverG = 0;
    for (const grams of mealUses) {
      const singlePacks = Math.max(1, Math.ceil((grams - EPS) / ing.std_pack_g));
      unpooledLeftoverG += Math.max(0, singlePacks * ing.std_pack_g - grams);
    }

    const isPerishable = ing.shelf_type === "PERISHABLE";
    const rawWasteG = isPerishable ? pack.raw_leftover_g : 0;
    const adjustedWasteG = isPerishable ? pack.adjusted_leftover_g : 0;
    const itemUnpooledWasteG = isPerishable ? normalizeZero(unpooledLeftoverG) : 0;

    const alreadyHave = alreadyHaveSet.has(ingredientId);
    const packsToBuy = alreadyHave ? 0 : pack.adjusted_packs;
    const estimatedSpend = normalizeZero(packsToBuy * ctx.packPrice);
    const consumedCost = normalizeZero((totalRawGrams / 1000) * ctx.convertedPricePerKg);
    const perishableOverlapOk = !isPerishable || mealUseCount >= 2 || adjustedWasteG <= EPS;

    if (!perishableOverlapOk) {
      flaggedSingleUsePerishables.push(ingredientId);
    }

    packageWasteRawG += rawWasteG;
    packageWasteAdjustedG += adjustedWasteG;
    unpooledWasteRawG += itemUnpooledWasteG;
    groceryPurchaseCost += estimatedSpend;

    shoppingList.push({
      ingredient_id: ingredientId,
      name: ing.name,
      ...(ing.name_ar !== undefined ? { name_ar: ing.name_ar } : {}),
      aisle: ing.aisle,
      shelf_type: ing.shelf_type,
      currency: targetCurrency,
      std_pack_g: ing.std_pack_g,
      pack_price: ctx.packPrice,
      total_raw_grams: totalRawGrams,
      adjusted_grams: pack.adjusted_grams,
      tolerance_delta_g: pack.tolerance_delta_g,
      meal_use_count: mealUseCount,
      raw_packs: pack.raw_packs,
      adjusted_packs: pack.adjusted_packs,
      already_have: alreadyHave,
      packs_to_buy: packsToBuy,
      raw_leftover_g: pack.raw_leftover_g,
      adjusted_leftover_g: pack.adjusted_leftover_g,
      raw_waste_g: rawWasteG,
      adjusted_waste_g: adjustedWasteG,
      tolerance_waste_saved_g: normalizeZero(rawWasteG - adjustedWasteG),
      unpooled_raw_waste_g: itemUnpooledWasteG,
      consumed_cost: consumedCost,
      estimated_spend: estimatedSpend,
      perishable_overlap_ok: perishableOverlapOk,
    });
  }

  flaggedSingleUsePerishables.sort(compareAscii);
  const roundedGrocery = normalizeZero(groceryPurchaseCost);

  return ok({
    currency: targetCurrency,
    daily_summaries: dailySummaries,
    total_protein_g: normalizeZero(totalProtein),
    total_fat_g: normalizeZero(totalFat),
    total_kcal: normalizeZero(totalKcal),
    days_meeting_protein_floor: daysMeetingProtein,
    days_within_fat_cap: daysWithinFat,
    total_consumed_cost: normalizeZero(totalConsumedCost),
    grocery_purchase_cost: roundedGrocery,
    weekly_budget_cap: normalizeZero(input.profile.weekly_budget_cap),
    budget_delta: normalizeZero(input.profile.weekly_budget_cap - roundedGrocery),
    within_budget: roundedGrocery <= input.profile.weekly_budget_cap + EPS,
    package_waste_raw_g: normalizeZero(packageWasteRawG),
    package_waste_adjusted_g: normalizeZero(packageWasteAdjustedG),
    tolerance_waste_saved_g: normalizeZero(packageWasteRawG - packageWasteAdjustedG),
    unpooled_package_waste_raw_g: normalizeZero(unpooledWasteRawG),
    waste_avoided_g: normalizeZero(unpooledWasteRawG - packageWasteAdjustedG),
    all_perishables_overlap_ok: flaggedSingleUsePerishables.length === 0,
    flagged_single_use_perishable_ids: flaggedSingleUsePerishables,
    shopping_list: shoppingList,
  });
}
